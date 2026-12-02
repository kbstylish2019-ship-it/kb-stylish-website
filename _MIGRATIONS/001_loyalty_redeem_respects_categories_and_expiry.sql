-- 2026-12-02 (Build D, item 7). private.redeem_loyalty_reward did not apply loyalty_config.eligible_service_categories
-- (earning does) and did not skip vouchers whose expires_at has passed, so a voucher could be spent on a service the admin
-- had excluded, or after it expired. Same body as 20260705091518_loyalty_customer_rpcs.sql plus those two checks.
-- Idempotent (CREATE OR REPLACE, same signature and grants). Harmless while eligible_service_categories IS NULL (default).
-- Rollback: re-run the function body from 20260705091518_loyalty_customer_rpcs.sql.
BEGIN;

CREATE OR REPLACE FUNCTION private.redeem_loyalty_reward(p_user_id uuid, p_reservation_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = private, public, pg_temp
AS $$
DECLARE
  v_config public.loyalty_config;
  v_reservation public.booking_reservations;
  v_category text;
  v_reward_id uuid;
  v_confirm jsonb;
  v_booking_id uuid;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_config FROM public.loyalty_config WHERE id = 1;
  IF v_config IS NULL OR NOT v_config.is_active THEN
    RETURN jsonb_build_object('success', false, 'code', 'PROGRAM_INACTIVE',
      'error', 'The rewards program is not currently active.');
  END IF;

  SELECT * INTO v_reservation
  FROM public.booking_reservations
  WHERE id = p_reservation_id
    AND customer_user_id = p_user_id
    AND status = 'reserved'
    AND expires_at > NOW()
  FOR UPDATE;
  IF v_reservation IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'RESERVATION_INVALID',
      'error', 'Reservation not found, expired, or not yours.');
  END IF;

  IF v_config.reward_max_value_cents IS NOT NULL
     AND v_reservation.price_cents > v_config.reward_max_value_cents THEN
    RETURN jsonb_build_object('success', false, 'code', 'REWARD_CAP_EXCEEDED',
      'error', format('Your free-booking voucher covers bookings up to Rs %s. This booking is Rs %s. Please choose the regular payment option.',
        (v_config.reward_max_value_cents / 100)::text,
        (v_reservation.price_cents / 100)::text),
      'max_value_cents', v_config.reward_max_value_cents,
      'booking_price_cents', v_reservation.price_cents);
  END IF;

  -- NEW: same category rule the earn trigger uses (private.process_loyalty_booking_event).
  IF v_config.eligible_service_categories IS NOT NULL THEN
    SELECT s.category INTO v_category FROM public.services s WHERE s.id = v_reservation.service_id;
    IF v_category IS NULL OR NOT (v_category = ANY (v_config.eligible_service_categories)) THEN
      RETURN jsonb_build_object('success', false, 'code', 'CATEGORY_INELIGIBLE',
        'error', 'Free bookings do not cover this kind of service. Please choose the regular payment option.');
    END IF;
  END IF;

  -- Status-guarded consumption: two concurrent redeems cannot both spend one voucher.
  -- NEW: an expired voucher is not spendable (get_my_loyalty_status already lists only status='available').
  UPDATE public.loyalty_rewards
  SET status = 'redeemed', redeemed_at = NOW(), updated_at = NOW()
  WHERE id = (
    SELECT id FROM public.loyalty_rewards
    WHERE customer_user_id = p_user_id AND status = 'available'
      AND (expires_at IS NULL OR expires_at > NOW())
    ORDER BY earned_at, id
    LIMIT 1
    FOR UPDATE SKIP LOCKED
  ) AND status = 'available'
  RETURNING id INTO v_reward_id;

  IF v_reward_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NO_REWARD',
      'error', 'No free-booking voucher available.');
  END IF;

  -- From here on: RAISE on failure => full rollback, voucher stays available.
  v_confirm := public.confirm_booking_reservation(p_reservation_id, NULL);
  IF NOT COALESCE((v_confirm->>'success')::boolean, false) THEN
    RAISE EXCEPTION 'Reward redemption failed to confirm booking: %',
      COALESCE(v_confirm->>'error', 'unknown');
  END IF;
  v_booking_id := (v_confirm->>'booking_id')::uuid;

  UPDATE public.bookings
  SET is_reward_redemption = true,
      price_cents = 0,
      metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
        'loyalty_reward_id', v_reward_id,
        'original_price_cents', v_reservation.price_cents,
        'finalized_by', 'redeem_loyalty_reward')
  WHERE id = v_booking_id;

  UPDATE public.loyalty_rewards
  SET redeemed_booking_id = v_booking_id,
      redeemed_value_cents = v_reservation.price_cents,
      updated_at = NOW()
  WHERE id = v_reward_id;

  INSERT INTO public.loyalty_ledger
    (customer_user_id, booking_id, reward_id, event_type, reward_delta, reason, actor_role, created_by)
  VALUES
    (p_user_id, v_booking_id, v_reward_id, 'redeem', -1, 'free_booking_redeemed', 'customer', p_user_id);

  RETURN jsonb_build_object('success', true, 'booking_id', v_booking_id, 'reward_id', v_reward_id);
END;
$$;
REVOKE ALL ON FUNCTION private.redeem_loyalty_reward(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.redeem_loyalty_reward(uuid, uuid) TO authenticated;

COMMIT;
