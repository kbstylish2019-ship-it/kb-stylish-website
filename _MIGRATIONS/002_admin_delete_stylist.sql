-- Build C (2 Dec 2026): admins need to DELETE a stylist who never took a booking (deactivate already exists: toggle_stylist_active).
-- Refuses when any booking / reservation / customer-data access row exists — those must be kept, so the admin deactivates instead.
-- Deletes stylist_profiles (cascades: schedules, services, specialties, overrides, override budget, ratings, change log),
-- switches off the stylist role (same as revoke_user_role) and bumps role_version. The login account is NOT deleted —
-- the person can still shop as a customer. Idempotent (CREATE OR REPLACE).

CREATE OR REPLACE FUNCTION public.admin_delete_stylist(p_user_id uuid) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE
  v_bookings int;
  v_reservations int;
  v_access int;
  v_name text;
BEGIN
  IF NOT public.user_has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'code', 'FORBIDDEN', 'error', 'Only admins can delete stylists.');
  END IF;

  SELECT display_name INTO v_name FROM public.stylist_profiles WHERE user_id = p_user_id;
  IF v_name IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NOT_FOUND', 'error', 'This stylist was not found. They may already be deleted.');
  END IF;

  SELECT count(*) INTO v_bookings FROM public.bookings WHERE stylist_user_id = p_user_id;
  SELECT count(*) INTO v_reservations FROM public.booking_reservations WHERE stylist_user_id = p_user_id;
  SELECT count(*) INTO v_access FROM private.customer_data_access_log WHERE stylist_user_id = p_user_id;

  IF v_bookings > 0 OR v_reservations > 0 OR v_access > 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'HAS_BOOKINGS',
      'bookings', v_bookings, 'reservations', v_reservations,
      'error', format('%s has %s booking(s), so they cannot be deleted. Deactivate them instead — this hides them from booking and keeps the history.', v_name, v_bookings + v_reservations));
  END IF;

  DELETE FROM private.availability_cache WHERE stylist_user_id = p_user_id;
  DELETE FROM public.stylist_profiles WHERE user_id = p_user_id;

  UPDATE public.user_roles SET is_active = false
   WHERE user_id = p_user_id AND role_id = (SELECT id FROM public.roles WHERE name = 'stylist');
  UPDATE public.user_profiles SET role_version = role_version + 1 WHERE id = p_user_id;

  INSERT INTO public.user_audit_log (user_id, action, resource_type, resource_id, old_values)
  VALUES (auth.uid(), 'stylist_deleted', 'stylist_profile', p_user_id, jsonb_build_object('display_name', v_name));

  RETURN jsonb_build_object('success', true, 'user_id', p_user_id, 'display_name', v_name);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_stylist(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_stylist(uuid) TO authenticated;
