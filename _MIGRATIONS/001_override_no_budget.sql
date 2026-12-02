-- Build C (2 Dec 2026): stylists are salaried staff; the "10 changes/month + 3 emergency" quota on time-off is removed.
-- Same signature as the live function (db-dump/schema.sql:9528), so CREATE OR REPLACE swaps the body in place.
-- KEPT: advisory lock, stylist-role guard, active-profile guard, no-past-date guard, schedule_overrides insert, change log.
-- DROPPED: the stylist_override_budgets read/reset/enforce/decrement. The table is left in place (unused) — no data loss.
-- Idempotent: re-running replaces the function with the same body.

CREATE OR REPLACE FUNCTION public.request_availability_override(
  p_stylist_id uuid,
  p_target_date date,
  p_is_closed boolean DEFAULT true,
  p_reason text DEFAULT NULL::text,
  p_is_emergency boolean DEFAULT false
) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE
  v_override_id UUID;
  v_lock_acquired BOOLEAN;
BEGIN
  -- Still serialise per stylist so a double-tap cannot create two rows at once.
  SELECT pg_try_advisory_xact_lock(hashtext(p_stylist_id::text || '_override_budget')) INTO v_lock_acquired;
  IF NOT v_lock_acquired THEN
    RETURN jsonb_build_object('success', false,
      'error', 'Another request is being saved. Please try again in a moment.',
      'code', 'CONCURRENT_REQUEST_IN_PROGRESS');
  END IF;

  -- The caller may only act for themselves (the API passes auth.uid(); this closes direct-RPC misuse).
  IF auth.uid() IS NOT NULL AND auth.uid() <> p_stylist_id AND NOT public.user_has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized', 'code', 'UNAUTHORIZED');
  END IF;

  IF NOT public.user_has_role(p_stylist_id, 'stylist') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized: Stylist role required', 'code', 'UNAUTHORIZED');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.stylist_profiles WHERE user_id = p_stylist_id AND is_active = true) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Stylist profile not found or inactive', 'code', 'NOT_FOUND');
  END IF;

  IF p_target_date < CURRENT_DATE THEN
    RETURN jsonb_build_object('success', false, 'error', 'Cannot request time off for past dates', 'code', 'INVALID_DATE');
  END IF;

  INSERT INTO public.schedule_overrides (
    override_type, applies_to_all_stylists, stylist_user_id, start_date, end_date,
    is_closed, priority, reason, created_by
  ) VALUES (
    'stylist_vacation', FALSE, p_stylist_id, p_target_date, p_target_date,
    p_is_closed, CASE WHEN p_is_emergency THEN 100 ELSE 50 END,
    COALESCE(p_reason, 'Stylist requested time off'), p_stylist_id
  ) RETURNING id INTO v_override_id;

  INSERT INTO private.schedule_change_log (
    stylist_user_id, change_date, change_type, reason, is_emergency, ip_address, user_agent
  ) VALUES (
    p_stylist_id, p_target_date, 'availability_override', p_reason, p_is_emergency,
    inet_client_addr(), current_setting('request.headers', true)::json->>'user-agent'
  );

  RETURN jsonb_build_object('success', true, 'overrideId', v_override_id, 'message', 'Time off saved');

EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM, 'code', 'INTERNAL_ERROR');
END;
$$;

COMMENT ON FUNCTION public.request_availability_override(uuid, date, boolean, text, boolean) IS
  'Stylist time-off request. No monthly/emergency quota since 2 Dec 2026 (salaried staff). Keeps role/active/future-date guards and logging.';
