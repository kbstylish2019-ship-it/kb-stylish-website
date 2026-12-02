-- 2026-12-02  Business CRM inside the website  (NOT YET APPLIED - the head reviews and applies this)
--
-- Why: the owner opened the site, found no customer/booking management and said "CRM wala kei dekhiyena".
-- /admin/crm only showed loyalty stamps. This migration adds what a salon + beauty-shop owner needs day to day:
--   * three small tables for staff-written data the system has nowhere to keep: notes, tags, follow-up date
--   * admin-only RPCs for the aggregates (overview, customer list, customer 360, bookings list) so the UI never
--     has to read auth.users or other people's rows directly
--   * an admin-checked wrapper around update_booking_status
--   * ensure_my_profile_v1  (QA S-01: customers with no user_profiles row bounced from /profile)
--   * roll_my_override_budget_v1 + one-time roll of stale budgets  (QA S-08: "Resets Jul 1, 2026" shown in Nov)
--
-- Idempotent: create table/index if not exists, create or replace function, drop policy if exists + create.
-- Admin check = public.user_has_role(auth.uid(), 'admin'), the same check the July loyalty CRM RPCs use
-- (20260705091615_loyalty_admin_crm_rpcs.sql). Every RPC is SECURITY DEFINER with search_path = public, pg_temp,
-- verifies admin FIRST, and is revoked from PUBLIC/anon. No pgcrypto is used.
--
-- Rollback (nothing else depends on these):
--   drop function public.crm_overview_v1(), public.crm_list_customers_v1(text,text,text,text,integer,integer),
--     public.crm_get_customer_v1(uuid), public.crm_list_bookings_v1(timestamptz,timestamptz,text,uuid,uuid,text,integer),
--     public.crm_booking_filters_v1(), public.crm_update_booking_status_v1(uuid,text,text),
--     public.crm_add_note_v1(uuid,text), public.crm_delete_note_v1(uuid), public.crm_set_tags_v1(uuid,text[]),
--     public.crm_list_tags_v1(), public.crm_set_follow_up_v1(uuid,date,text), public.crm_assert_admin_v1(),
--     public.ensure_my_profile_v1(), public.roll_my_override_budget_v1();
--   drop table public.crm_customer_notes, public.crm_customer_tags, public.crm_customer_followups;

BEGIN;

-- ---------------------------------------------------------------------------------------------------------
-- 1. Tables (RLS on, admin-only; writes go through the RPCs below)
-- ---------------------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_customer_notes (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body             text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000),
  created_by       uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS crm_customer_notes_customer_idx
  ON public.crm_customer_notes (customer_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.crm_customer_tags (
  customer_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tag              text NOT NULL CHECK (tag = lower(btrim(tag)) AND char_length(tag) BETWEEN 1 AND 30),
  created_by       uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (customer_user_id, tag)
);
CREATE INDEX IF NOT EXISTS crm_customer_tags_tag_idx ON public.crm_customer_tags (tag);

CREATE TABLE IF NOT EXISTS public.crm_customer_followups (
  customer_user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  follow_up_on     date NOT NULL,
  note             text NULL CHECK (note IS NULL OR char_length(note) <= 500),
  updated_by       uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS crm_customer_followups_due_idx ON public.crm_customer_followups (follow_up_on);

ALTER TABLE public.crm_customer_notes     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_customer_tags      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_customer_followups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage CRM notes" ON public.crm_customer_notes;
CREATE POLICY "Admins manage CRM notes" ON public.crm_customer_notes
  FOR ALL TO authenticated
  USING (public.user_has_role(auth.uid(), 'admin'))
  WITH CHECK (public.user_has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins manage CRM tags" ON public.crm_customer_tags;
CREATE POLICY "Admins manage CRM tags" ON public.crm_customer_tags
  FOR ALL TO authenticated
  USING (public.user_has_role(auth.uid(), 'admin'))
  WITH CHECK (public.user_has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins manage CRM follow-ups" ON public.crm_customer_followups;
CREATE POLICY "Admins manage CRM follow-ups" ON public.crm_customer_followups
  FOR ALL TO authenticated
  USING (public.user_has_role(auth.uid(), 'admin'))
  WITH CHECK (public.user_has_role(auth.uid(), 'admin'));

-- Same grant shape as the loyalty tables: nothing for anon; authenticated may SELECT but the policy lets only
-- admins see rows. All writes go through the SECURITY DEFINER RPCs.
REVOKE ALL ON public.crm_customer_notes, public.crm_customer_tags, public.crm_customer_followups FROM anon, authenticated;
GRANT SELECT ON public.crm_customer_notes, public.crm_customer_tags, public.crm_customer_followups TO authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- 2. Admin guard used by every RPC below
-- ---------------------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.crm_assert_admin_v1()
RETURNS void
LANGUAGE plpgsql
STABLE
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.user_has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Access denied - admin role required' USING ERRCODE = '42501';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.crm_assert_admin_v1() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- 3. Overview  (all "today"/"month" boundaries are Asia/Kathmandu, like the loyalty CRM)
--    revenue this month = completed bookings (by appointment date) + orders that are confirmed/processing/
--    shipped/delivered (by order date). Pending (not yet confirmed) and cancelled/refunded orders are NOT revenue.
--    repeat-customer rate = customers with >= 2 non-cancelled bookings+orders / customers with >= 1.
-- ---------------------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.crm_overview_v1()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tz          constant text := 'Asia/Kathmandu';
  v_today_start timestamptz := (date_trunc('day',   now() AT TIME ZONE 'Asia/Kathmandu')) AT TIME ZONE 'Asia/Kathmandu';
  v_month_start timestamptz := (date_trunc('month', now() AT TIME ZONE 'Asia/Kathmandu')) AT TIME ZONE 'Asia/Kathmandu';
  v_today_date  date := (now() AT TIME ZONE 'Asia/Kathmandu')::date;
  v_today       jsonb;
  v_today_list  jsonb;
  v_new_cust    bigint;
  v_orders_pend bigint;
  v_orders_prep bigint;
  v_rev_book    bigint;
  v_rev_orders  bigint;
  v_rep_total   bigint;
  v_rep_repeat  bigint;
  v_followups   bigint;
  v_upcoming    bigint;
BEGIN
  PERFORM public.crm_assert_admin_v1();

  SELECT jsonb_build_object(
    'total',     COUNT(*),
    'pending',   COUNT(*) FILTER (WHERE status = 'pending'),
    'confirmed', COUNT(*) FILTER (WHERE status = 'confirmed'),
    'in_progress', COUNT(*) FILTER (WHERE status = 'in_progress'),
    'completed', COUNT(*) FILTER (WHERE status = 'completed'),
    'cancelled', COUNT(*) FILTER (WHERE status = 'cancelled'),
    'no_show',   COUNT(*) FILTER (WHERE status = 'no_show'))
  INTO v_today
  FROM public.bookings
  WHERE start_time >= v_today_start AND start_time < v_today_start + interval '1 day';

  SELECT COALESCE(jsonb_agg(r ORDER BY r->>'start_time'), '[]'::jsonb) INTO v_today_list
  FROM (
    SELECT jsonb_build_object(
      'id', b.id, 'start_time', b.start_time, 'status', b.status,
      'customer_user_id', b.customer_user_id, 'customer_name', b.customer_name,
      'service_name', s.name, 'stylist_name', sp.display_name) AS r
    FROM public.bookings b
    LEFT JOIN public.services s ON s.id = b.service_id
    LEFT JOIN public.stylist_profiles sp ON sp.user_id = b.stylist_user_id
    WHERE b.start_time >= v_today_start AND b.start_time < v_today_start + interval '1 day'
      AND b.status NOT IN ('cancelled')
    ORDER BY b.start_time
    LIMIT 30
  ) t;

  SELECT COUNT(*) INTO v_new_cust
  FROM auth.users u
  WHERE u.created_at >= now() - interval '7 days'
    AND COALESCE(u.email, '') NOT LIKE 'deleted+%@deleted.kbstylish.invalid';

  SELECT COUNT(*) FILTER (WHERE status = 'pending'),
         COUNT(*) FILTER (WHERE status IN ('confirmed', 'processing'))
  INTO v_orders_pend, v_orders_prep
  FROM public.orders;

  SELECT COALESCE(SUM(price_cents), 0) INTO v_rev_book
  FROM public.bookings
  WHERE status = 'completed' AND start_time >= v_month_start;

  SELECT COALESCE(SUM(total_cents), 0) INTO v_rev_orders
  FROM public.orders
  WHERE status IN ('confirmed', 'processing', 'shipped', 'delivered') AND created_at >= v_month_start;

  WITH activity AS (
    SELECT customer_user_id AS uid FROM public.bookings WHERE status NOT IN ('cancelled')
    UNION ALL
    SELECT user_id FROM public.orders WHERE status NOT IN ('canceled', 'cancelled', 'refunded')
  ), per_customer AS (
    SELECT uid, COUNT(*) AS n FROM activity GROUP BY uid
  )
  SELECT COUNT(*), COUNT(*) FILTER (WHERE n >= 2) INTO v_rep_total, v_rep_repeat FROM per_customer;

  SELECT COUNT(*) INTO v_followups FROM public.crm_customer_followups WHERE follow_up_on <= v_today_date;

  SELECT COUNT(*) INTO v_upcoming
  FROM public.bookings
  WHERE start_time >= v_today_start + interval '1 day' AND start_time < v_today_start + interval '8 days'
    AND status IN ('pending', 'confirmed');

  RETURN jsonb_build_object(
    'timezone', v_tz,
    'today', v_today,
    'today_bookings', v_today_list,
    'upcoming_7d_bookings', v_upcoming,
    'new_customers_7d', v_new_cust,
    'orders_pending', v_orders_pend,
    'orders_in_progress', v_orders_prep,
    'revenue_month_cents', v_rev_book + v_rev_orders,
    'revenue_month_bookings_cents', v_rev_book,
    'revenue_month_orders_cents', v_rev_orders,
    'repeat_customers', v_rep_repeat,
    'active_customers', v_rep_total,
    'repeat_rate_pct', CASE WHEN v_rep_total = 0 THEN NULL ELSE round(100.0 * v_rep_repeat / v_rep_total, 1) END,
    'followups_due', v_followups,
    'generated_at', now()
  );
END;
$$;
REVOKE ALL ON FUNCTION public.crm_overview_v1() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_overview_v1() TO authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- 4. Customer list (search / tag filter / sort / paging all server-side; sort key is whitelisted, never concatenated)
--    A "customer" = any real account (deleted-account tombstones excluded). Staff accounts appear too, because
--    every signup gets the customer role.
--    spend: bookings with a payment_intent_id that are not cancelled (same rule as the loyalty CRM screen)
--           + orders that are not cancelled/refunded.
--    last visit = start of the latest COMPLETED booking.
-- ---------------------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.crm_list_customers_v1(
  p_search text    DEFAULT NULL,
  p_tag    text    DEFAULT NULL,
  p_sort   text    DEFAULT 'joined',
  p_dir    text    DEFAULT 'desc',
  p_limit  integer DEFAULT 50,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_sort   text    := CASE WHEN p_sort IN ('name','joined','orders','spent','bookings','last_visit','points')
                           THEN p_sort ELSE 'joined' END;
  v_dir    text    := CASE WHEN lower(COALESCE(p_dir, '')) = 'asc' THEN 'asc' ELSE 'desc' END;
  v_limit  integer := LEAST(GREATEST(COALESCE(p_limit, 50), 1), 5000);
  v_offset integer := GREATEST(COALESCE(p_offset, 0), 0);
  v_search text    := NULLIF(btrim(COALESCE(p_search, '')), '');
  v_like   text;
  v_tag    text    := NULLIF(lower(btrim(COALESCE(p_tag, ''))), '');
  v_result jsonb;
BEGIN
  PERFORM public.crm_assert_admin_v1();

  IF v_search IS NOT NULL THEN
    v_like := '%' || replace(replace(replace(v_search, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  END IF;

  WITH bk AS (
    SELECT customer_user_id AS uid,
           COUNT(*) FILTER (WHERE status <> 'cancelled')                                   AS bookings_count,
           COUNT(*) FILTER (WHERE status = 'completed')                                    AS bookings_completed,
           COALESCE(SUM(price_cents) FILTER (WHERE payment_intent_id IS NOT NULL
                                             AND status <> 'cancelled'), 0)                AS booking_spend,
           MAX(start_time) FILTER (WHERE status = 'completed')                             AS last_visit,
           (array_agg(customer_phone ORDER BY start_time DESC)
              FILTER (WHERE customer_phone IS NOT NULL AND btrim(customer_phone) <> ''))[1] AS phone
    FROM public.bookings GROUP BY customer_user_id
  ), od AS (
    SELECT user_id AS uid,
           COUNT(*) FILTER (WHERE status NOT IN ('canceled','cancelled','refunded'))       AS orders_count,
           COALESCE(SUM(total_cents) FILTER (WHERE status NOT IN ('canceled','cancelled','refunded')), 0) AS order_spend,
           (array_agg(shipping_phone ORDER BY created_at DESC)
              FILTER (WHERE shipping_phone IS NOT NULL AND btrim(shipping_phone) <> ''))[1] AS phone
    FROM public.orders GROUP BY user_id
  ), tg AS (
    SELECT customer_user_id AS uid, array_agg(tag ORDER BY tag) AS tags
    FROM public.crm_customer_tags GROUP BY customer_user_id
  ), base AS (
    SELECT u.id                                             AS user_id,
           COALESCE(NULLIF(btrim(up.display_name), ''), split_part(u.email, '@', 1)) AS display_name,
           u.email                                          AS email,
           COALESCE(NULLIF(btrim(upd.phone), ''), bk.phone, od.phone) AS phone,
           u.created_at                                     AS joined_at,
           COALESCE(od.orders_count, 0)                     AS orders_count,
           COALESCE(od.order_spend, 0)                      AS order_spend_cents,
           COALESCE(bk.bookings_count, 0)                   AS bookings_count,
           COALESCE(bk.bookings_completed, 0)               AS bookings_completed,
           COALESCE(bk.booking_spend, 0)                    AS booking_spend_cents,
           COALESCE(bk.booking_spend, 0) + COALESCE(od.order_spend, 0) AS total_spend_cents,
           bk.last_visit                                    AS last_visit,
           COALESCE(la.current_stamps, 0)                   AS current_stamps,
           COALESCE(la.lifetime_stamps, 0)                  AS lifetime_stamps,
           COALESCE(tg.tags, ARRAY[]::text[])               AS tags,
           fu.follow_up_on                                  AS follow_up_on
    FROM auth.users u
    LEFT JOIN public.user_profiles up      ON up.id = u.id
    LEFT JOIN public.user_private_data upd ON upd.user_id = u.id
    LEFT JOIN bk ON bk.uid = u.id
    LEFT JOIN od ON od.uid = u.id
    LEFT JOIN tg ON tg.uid = u.id
    LEFT JOIN public.loyalty_accounts la   ON la.customer_user_id = u.id
    LEFT JOIN public.crm_customer_followups fu ON fu.customer_user_id = u.id
    WHERE COALESCE(u.email, '') NOT LIKE 'deleted+%@deleted.kbstylish.invalid'
  ), filtered AS (
    SELECT * FROM base b
    WHERE (v_like IS NULL OR b.display_name ILIKE v_like ESCAPE '\' OR b.email ILIKE v_like ESCAPE '\'
           OR b.phone ILIKE v_like ESCAPE '\')
      AND (v_tag IS NULL OR v_tag = ANY (b.tags))
  ), page AS (
    SELECT f.*, row_number() OVER (
      ORDER BY
        (CASE WHEN v_sort = 'name'       AND v_dir = 'asc'  THEN lower(f.display_name) END) ASC  NULLS LAST,
        (CASE WHEN v_sort = 'name'       AND v_dir = 'desc' THEN lower(f.display_name) END) DESC NULLS LAST,
        (CASE WHEN v_sort = 'joined'     AND v_dir = 'asc'  THEN f.joined_at END)           ASC  NULLS LAST,
        (CASE WHEN v_sort = 'joined'     AND v_dir = 'desc' THEN f.joined_at END)           DESC NULLS LAST,
        (CASE WHEN v_sort = 'orders'     AND v_dir = 'asc'  THEN f.orders_count END)        ASC  NULLS LAST,
        (CASE WHEN v_sort = 'orders'     AND v_dir = 'desc' THEN f.orders_count END)        DESC NULLS LAST,
        (CASE WHEN v_sort = 'spent'      AND v_dir = 'asc'  THEN f.total_spend_cents END)   ASC  NULLS LAST,
        (CASE WHEN v_sort = 'spent'      AND v_dir = 'desc' THEN f.total_spend_cents END)   DESC NULLS LAST,
        (CASE WHEN v_sort = 'bookings'   AND v_dir = 'asc'  THEN f.bookings_count END)      ASC  NULLS LAST,
        (CASE WHEN v_sort = 'bookings'   AND v_dir = 'desc' THEN f.bookings_count END)      DESC NULLS LAST,
        (CASE WHEN v_sort = 'last_visit' AND v_dir = 'asc'  THEN f.last_visit END)          ASC  NULLS LAST,
        (CASE WHEN v_sort = 'last_visit' AND v_dir = 'desc' THEN f.last_visit END)          DESC NULLS LAST,
        (CASE WHEN v_sort = 'points'     AND v_dir = 'asc'  THEN f.current_stamps END)      ASC  NULLS LAST,
        (CASE WHEN v_sort = 'points'     AND v_dir = 'desc' THEN f.current_stamps END)      DESC NULLS LAST,
        f.user_id
    ) AS rn
    FROM filtered f
  )
  SELECT jsonb_build_object(
    'total', (SELECT COUNT(*) FROM filtered),
    'limit', v_limit,
    'offset', v_offset,
    'rows', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'user_id', p.user_id, 'display_name', p.display_name, 'email', p.email, 'phone', p.phone,
        'joined_at', p.joined_at, 'orders_count', p.orders_count, 'order_spend_cents', p.order_spend_cents,
        'bookings_count', p.bookings_count, 'bookings_completed', p.bookings_completed,
        'booking_spend_cents', p.booking_spend_cents, 'total_spend_cents', p.total_spend_cents,
        'last_visit', p.last_visit, 'current_stamps', p.current_stamps, 'lifetime_stamps', p.lifetime_stamps,
        'tags', to_jsonb(p.tags), 'follow_up_on', p.follow_up_on) ORDER BY p.rn)
      FROM page p WHERE p.rn > v_offset AND p.rn <= v_offset + v_limit
    ), '[]'::jsonb),
    'generated_at', now()
  ) INTO v_result;

  RETURN v_result;
END;
$$;
REVOKE ALL ON FUNCTION public.crm_list_customers_v1(text, text, text, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_list_customers_v1(text, text, text, text, integer, integer) TO authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- 5. Customer 360
-- ---------------------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.crm_get_customer_v1(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user      auth.users;
  v_profile   public.user_profiles;
  v_private   public.user_private_data;
  v_account   public.loyalty_accounts;
  v_config    public.loyalty_config;
  v_roles     jsonb;
  v_addresses jsonb;
  v_orders    jsonb;
  v_bookings  jsonb;
  v_rewards   jsonb;
  v_ledger    jsonb;
  v_notes     jsonb;
  v_tags      jsonb;
  v_follow    jsonb;
  v_code      text;
  v_referrer  jsonb;
  v_referred  jsonb;
  v_totals    jsonb;
BEGIN
  PERFORM public.crm_assert_admin_v1();

  SELECT * INTO v_user FROM auth.users WHERE id = p_user_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  SELECT * INTO v_profile FROM public.user_profiles WHERE id = p_user_id;
  SELECT * INTO v_private FROM public.user_private_data WHERE user_id = p_user_id;
  SELECT * INTO v_account FROM public.loyalty_accounts WHERE customer_user_id = p_user_id;
  SELECT * INTO v_config  FROM public.loyalty_config WHERE id = 1;

  SELECT COALESCE(jsonb_agg(r.name ORDER BY r.name), '[]'::jsonb) INTO v_roles
  FROM public.user_roles ur JOIN public.roles r ON r.id = ur.role_id
  WHERE ur.user_id = p_user_id AND ur.is_active = true;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'id', a.id, 'type', a.type, 'is_default', a.is_default, 'street_address', a.street_address,
           'city', a.city, 'state_province', a.state_province, 'postal_code', a.postal_code)
           ORDER BY a.is_default DESC NULLS LAST, a.created_at DESC), '[]'::jsonb) INTO v_addresses
  FROM public.user_addresses a WHERE a.user_id = p_user_id;

  SELECT COALESCE(jsonb_agg(o ORDER BY o->>'created_at' DESC), '[]'::jsonb) INTO v_orders
  FROM (
    SELECT jsonb_build_object(
      'id', id, 'order_number', order_number, 'status', status, 'total_cents', total_cents,
      'payment_method', payment_method, 'created_at', created_at, 'shipping_city', shipping_city,
      'shipping_phone', shipping_phone) AS o
    FROM public.orders WHERE user_id = p_user_id ORDER BY created_at DESC LIMIT 50
  ) t;

  SELECT COALESCE(jsonb_agg(bk ORDER BY bk->>'start_time' DESC), '[]'::jsonb) INTO v_bookings
  FROM (
    SELECT jsonb_build_object(
      'id', b.id, 'start_time', b.start_time, 'status', b.status, 'price_cents', b.price_cents,
      'service_name', s.name, 'stylist_name', sp.display_name, 'branch_name', kb.name,
      'customer_notes', b.customer_notes, 'cancellation_reason', b.cancellation_reason) AS bk
    FROM public.bookings b
    LEFT JOIN public.services s ON s.id = b.service_id
    LEFT JOIN public.stylist_profiles sp ON sp.user_id = b.stylist_user_id
    LEFT JOIN public.kb_branches kb ON kb.id = sp.branch_id
    WHERE b.customer_user_id = p_user_id ORDER BY b.start_time DESC LIMIT 50
  ) t;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'id', id, 'status', status, 'earned_at', earned_at, 'redeemed_at', redeemed_at,
           'expires_at', expires_at) ORDER BY earned_at DESC), '[]'::jsonb) INTO v_rewards
  FROM public.loyalty_rewards WHERE customer_user_id = p_user_id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'event_type', event_type, 'stamps_delta', stamps_delta, 'reward_delta', reward_delta,
           'reason', reason, 'created_at', created_at) ORDER BY created_at DESC), '[]'::jsonb) INTO v_ledger
  FROM (SELECT * FROM public.loyalty_ledger WHERE customer_user_id = p_user_id ORDER BY created_at DESC LIMIT 30) l;

  SELECT code INTO v_code FROM public.loyalty_referral_codes WHERE user_id = p_user_id;

  SELECT jsonb_build_object('user_id', r.referrer_user_id,
                            'display_name', COALESCE(rp.display_name, ru.email),
                            'claimed_at', r.created_at, 'rewarded_at', r.rewarded_at)
  INTO v_referrer
  FROM public.loyalty_referrals r
  LEFT JOIN public.user_profiles rp ON rp.id = r.referrer_user_id
  LEFT JOIN auth.users ru ON ru.id = r.referrer_user_id
  WHERE r.referee_user_id = p_user_id;

  SELECT jsonb_build_object('claimed', COUNT(*), 'converted', COUNT(*) FILTER (WHERE rewarded_at IS NOT NULL))
  INTO v_referred
  FROM public.loyalty_referrals WHERE referrer_user_id = p_user_id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'id', n.id, 'body', n.body, 'created_at', n.created_at, 'created_by', n.created_by,
           'author_name', COALESCE(ap.display_name, 'Staff')) ORDER BY n.created_at DESC), '[]'::jsonb) INTO v_notes
  FROM public.crm_customer_notes n
  LEFT JOIN public.user_profiles ap ON ap.id = n.created_by
  WHERE n.customer_user_id = p_user_id;

  SELECT COALESCE(jsonb_agg(tag ORDER BY tag), '[]'::jsonb) INTO v_tags
  FROM public.crm_customer_tags WHERE customer_user_id = p_user_id;

  SELECT jsonb_build_object('follow_up_on', follow_up_on, 'note', note, 'updated_at', updated_at)
  INTO v_follow FROM public.crm_customer_followups WHERE customer_user_id = p_user_id;

  SELECT jsonb_build_object(
    'orders_count',        COUNT(*) FILTER (WHERE status NOT IN ('canceled','cancelled','refunded')),
    'order_spend_cents',   COALESCE(SUM(total_cents) FILTER (WHERE status NOT IN ('canceled','cancelled','refunded')), 0))
  INTO v_totals FROM public.orders WHERE user_id = p_user_id;

  v_totals := v_totals || (
    SELECT jsonb_build_object(
      'bookings_count',      COUNT(*) FILTER (WHERE status <> 'cancelled'),
      'bookings_completed',  COUNT(*) FILTER (WHERE status = 'completed'),
      'no_shows',            COUNT(*) FILTER (WHERE status = 'no_show'),
      'booking_spend_cents', COALESCE(SUM(price_cents) FILTER (WHERE payment_intent_id IS NOT NULL AND status <> 'cancelled'), 0),
      'last_visit',          MAX(start_time) FILTER (WHERE status = 'completed'))
    FROM public.bookings WHERE customer_user_id = p_user_id);

  RETURN jsonb_build_object(
    'found', true,
    'profile', jsonb_build_object(
      'user_id', v_user.id,
      'display_name', COALESCE(NULLIF(btrim(v_profile.display_name), ''), split_part(v_user.email, '@', 1)),
      'username', v_profile.username,
      'avatar_url', v_profile.avatar_url,
      'email', v_user.email,
      'phone', COALESCE(NULLIF(btrim(v_private.phone), ''),
                 (SELECT customer_phone FROM public.bookings WHERE customer_user_id = p_user_id
                    AND customer_phone IS NOT NULL AND btrim(customer_phone) <> '' ORDER BY start_time DESC LIMIT 1),
                 (SELECT shipping_phone FROM public.orders WHERE user_id = p_user_id
                    AND shipping_phone IS NOT NULL AND btrim(shipping_phone) <> '' ORDER BY created_at DESC LIMIT 1)),
      'joined_at', v_user.created_at,
      'last_sign_in_at', v_user.last_sign_in_at,
      'is_verified', COALESCE(v_profile.is_verified, false),
      'marketing_consent', COALESCE(v_private.marketing_consent, false),
      'roles', v_roles,
      'addresses', v_addresses),
    'totals', v_totals,
    'orders', v_orders,
    'bookings', v_bookings,
    'loyalty', jsonb_build_object(
      'is_active', COALESCE(v_config.is_active, false),
      'stamps_required', COALESCE(v_config.stamps_required, 5),
      'current_stamps', COALESCE(v_account.current_stamps, 0),
      'lifetime_stamps', COALESCE(v_account.lifetime_stamps, 0),
      'rewards', v_rewards,
      'ledger', v_ledger),
    'referral', jsonb_build_object('code', v_code, 'referred_by', v_referrer,
                                   'referred', COALESCE(v_referred, jsonb_build_object('claimed', 0, 'converted', 0))),
    'notes', v_notes,
    'tags', v_tags,
    'follow_up', v_follow
  );
END;
$$;
REVOKE ALL ON FUNCTION public.crm_get_customer_v1(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_get_customer_v1(uuid) TO authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- 6. Bookings (list for a time window + filter option lists + status change)
-- ---------------------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.crm_list_bookings_v1(
  p_from    timestamptz DEFAULT NULL,
  p_to      timestamptz DEFAULT NULL,
  p_status  text        DEFAULT NULL,
  p_branch  uuid        DEFAULT NULL,
  p_stylist uuid        DEFAULT NULL,
  p_search  text        DEFAULT NULL,
  p_limit   integer     DEFAULT 500
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_limit  integer := LEAST(GREATEST(COALESCE(p_limit, 500), 1), 2000);
  v_search text    := NULLIF(btrim(COALESCE(p_search, '')), '');
  v_like   text;
  v_status text    := NULLIF(btrim(COALESCE(p_status, '')), '');
  v_rows   jsonb;
  v_total  bigint;
BEGIN
  PERFORM public.crm_assert_admin_v1();

  IF v_status IS NOT NULL AND v_status NOT IN ('pending','confirmed','in_progress','completed','cancelled','no_show') THEN
    RAISE EXCEPTION 'Unknown booking status: %', v_status USING ERRCODE = '22023';
  END IF;
  IF v_search IS NOT NULL THEN
    v_like := '%' || replace(replace(replace(v_search, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  END IF;

  WITH q AS (
    SELECT b.*, s.name AS service_name, s.duration_minutes, sp.display_name AS stylist_name,
           sp.branch_id AS branch_id, kb.name AS branch_name
    FROM public.bookings b
    LEFT JOIN public.services s ON s.id = b.service_id
    LEFT JOIN public.stylist_profiles sp ON sp.user_id = b.stylist_user_id
    LEFT JOIN public.kb_branches kb ON kb.id = sp.branch_id
    WHERE (p_from IS NULL OR b.start_time >= p_from)
      AND (p_to   IS NULL OR b.start_time <  p_to)
      AND (v_status IS NULL OR b.status = v_status)
      AND (p_stylist IS NULL OR b.stylist_user_id = p_stylist)
      AND (p_branch  IS NULL OR sp.branch_id = p_branch)
      AND (v_like IS NULL OR b.customer_name ILIKE v_like ESCAPE '\' OR b.customer_phone ILIKE v_like ESCAPE '\'
           OR b.customer_email ILIKE v_like ESCAPE '\')
  ), lim AS (
    SELECT * FROM q ORDER BY start_time ASC, id LIMIT v_limit
  )
  SELECT (SELECT COUNT(*) FROM q),
         COALESCE(jsonb_agg(jsonb_build_object(
           'id', id, 'start_time', start_time, 'end_time', end_time, 'status', status,
           'price_cents', price_cents, 'paid', payment_intent_id IS NOT NULL,
           'customer_user_id', customer_user_id, 'customer_name', customer_name,
           'customer_phone', customer_phone, 'customer_email', customer_email, 'customer_notes', customer_notes,
           'stylist_user_id', stylist_user_id, 'stylist_name', stylist_name,
           'branch_id', branch_id, 'branch_name', branch_name,
           'service_name', service_name, 'duration_minutes', duration_minutes,
           'cancellation_reason', cancellation_reason, 'booking_source', booking_source)
           ORDER BY start_time ASC, id), '[]'::jsonb)
  INTO v_total, v_rows
  FROM lim;

  RETURN jsonb_build_object('total', v_total, 'limit', v_limit, 'rows', v_rows, 'generated_at', now());
END;
$$;
REVOKE ALL ON FUNCTION public.crm_list_bookings_v1(timestamptz, timestamptz, text, uuid, uuid, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_list_bookings_v1(timestamptz, timestamptz, text, uuid, uuid, text, integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.crm_booking_filters_v1()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public.crm_assert_admin_v1();
  RETURN jsonb_build_object(
    'branches', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', id, 'name', name) ORDER BY display_order, name)
                          FROM public.kb_branches WHERE is_active), '[]'::jsonb),
    'stylists', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', user_id, 'name', display_name, 'branch_id', branch_id)
                                           ORDER BY display_name)
                          FROM public.stylist_profiles WHERE is_active), '[]'::jsonb));
END;
$$;
REVOKE ALL ON FUNCTION public.crm_booking_filters_v1() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_booking_filters_v1() TO authenticated;

-- Admin-checked wrapper. update_booking_status() only checks ownership when p_actor_role = 'stylist', so it
-- must never be reachable by a non-admin passing 'admin' - this wrapper is the admin entry point. It keeps all
-- of that function's rules (valid transitions, no completing a future booking, cancel needs a reason, history row).
CREATE OR REPLACE FUNCTION public.crm_update_booking_status_v1(
  p_booking_id uuid,
  p_new_status text,
  p_reason     text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public.crm_assert_admin_v1();
  IF p_new_status IS NULL OR p_new_status NOT IN ('confirmed','in_progress','completed','cancelled','no_show') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid status', 'code', 'INVALID_INPUT');
  END IF;
  RETURN public.update_booking_status(p_booking_id, p_new_status, p_reason, 'admin');
END;
$$;
REVOKE ALL ON FUNCTION public.crm_update_booking_status_v1(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_update_booking_status_v1(uuid, text, text) TO authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- 7. Notes, tags, follow-up
-- ---------------------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.crm_add_note_v1(p_user_id uuid, p_body text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_note public.crm_customer_notes;
  v_body text := btrim(COALESCE(p_body, ''));
BEGIN
  PERFORM public.crm_assert_admin_v1();
  IF char_length(v_body) < 1 OR char_length(v_body) > 2000 THEN
    RETURN jsonb_build_object('success', false, 'error', 'A note must be 1 to 2000 characters');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Customer not found');
  END IF;
  INSERT INTO public.crm_customer_notes (customer_user_id, body, created_by)
  VALUES (p_user_id, v_body, auth.uid()) RETURNING * INTO v_note;
  RETURN jsonb_build_object('success', true, 'note', jsonb_build_object(
    'id', v_note.id, 'body', v_note.body, 'created_at', v_note.created_at, 'created_by', v_note.created_by,
    'author_name', COALESCE((SELECT display_name FROM public.user_profiles WHERE id = auth.uid()), 'Staff')));
END;
$$;
REVOKE ALL ON FUNCTION public.crm_add_note_v1(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_add_note_v1(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.crm_delete_note_v1(p_note_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_n integer;
BEGIN
  PERFORM public.crm_assert_admin_v1();
  DELETE FROM public.crm_customer_notes WHERE id = p_note_id;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN jsonb_build_object('success', v_n > 0);
END;
$$;
REVOKE ALL ON FUNCTION public.crm_delete_note_v1(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_delete_note_v1(uuid) TO authenticated;

-- Replaces the customer's whole tag set. Tags are normalised: trimmed, lower-cased, commas stripped, <= 30 chars, <= 12 per customer.
CREATE OR REPLACE FUNCTION public.crm_set_tags_v1(p_user_id uuid, p_tags text[])
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tags text[];
BEGIN
  PERFORM public.crm_assert_admin_v1();
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Customer not found');
  END IF;

  SELECT COALESCE(array_agg(t ORDER BY t), ARRAY[]::text[]) INTO v_tags
  FROM (
    SELECT DISTINCT left(lower(btrim(replace(x, ',', ' '))), 30) AS t
    FROM unnest(COALESCE(p_tags, ARRAY[]::text[])) AS x
  ) s WHERE t <> '';

  IF COALESCE(array_length(v_tags, 1), 0) > 12 THEN
    RETURN jsonb_build_object('success', false, 'error', 'A customer can have at most 12 tags');
  END IF;

  DELETE FROM public.crm_customer_tags WHERE customer_user_id = p_user_id AND NOT (tag = ANY (v_tags));
  INSERT INTO public.crm_customer_tags (customer_user_id, tag, created_by)
  SELECT p_user_id, t, auth.uid() FROM unnest(v_tags) AS t
  ON CONFLICT (customer_user_id, tag) DO NOTHING;

  RETURN jsonb_build_object('success', true, 'tags', to_jsonb(v_tags));
END;
$$;
REVOKE ALL ON FUNCTION public.crm_set_tags_v1(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_set_tags_v1(uuid, text[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.crm_list_tags_v1()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public.crm_assert_admin_v1();
  RETURN COALESCE((SELECT jsonb_agg(jsonb_build_object('tag', tag, 'count', n) ORDER BY n DESC, tag)
                   FROM (SELECT tag, COUNT(*) AS n FROM public.crm_customer_tags GROUP BY tag) t), '[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.crm_list_tags_v1() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_list_tags_v1() TO authenticated;

-- p_follow_up_on NULL clears the follow-up.
CREATE OR REPLACE FUNCTION public.crm_set_follow_up_v1(p_user_id uuid, p_follow_up_on date, p_note text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_note text := NULLIF(btrim(COALESCE(p_note, '')), '');
BEGIN
  PERFORM public.crm_assert_admin_v1();
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Customer not found');
  END IF;
  IF p_follow_up_on IS NULL THEN
    DELETE FROM public.crm_customer_followups WHERE customer_user_id = p_user_id;
    RETURN jsonb_build_object('success', true, 'follow_up', NULL);
  END IF;
  IF v_note IS NOT NULL AND char_length(v_note) > 500 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Follow-up note is limited to 500 characters');
  END IF;
  INSERT INTO public.crm_customer_followups (customer_user_id, follow_up_on, note, updated_by, updated_at)
  VALUES (p_user_id, p_follow_up_on, v_note, auth.uid(), now())
  ON CONFLICT (customer_user_id) DO UPDATE
    SET follow_up_on = EXCLUDED.follow_up_on, note = EXCLUDED.note,
        updated_by = EXCLUDED.updated_by, updated_at = now();
  RETURN jsonb_build_object('success', true,
    'follow_up', jsonb_build_object('follow_up_on', p_follow_up_on, 'note', v_note));
END;
$$;
REVOKE ALL ON FUNCTION public.crm_set_follow_up_v1(uuid, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_set_follow_up_v1(uuid, date, text) TO authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- 8. QA S-01: a signed-in customer with no user_profiles row (handle_new_user swallows its own errors, so a
--    signup that hit e.g. a username collision ends up with an auth user and no profile). user_profiles has no
--    INSERT policy for users, so the lazy create has to be a SECURITY DEFINER function scoped to auth.uid().
--    Mirrors handle_new_user: same username/display-name rules, customer role if none yet. Returns the row.
-- ---------------------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ensure_my_profile_v1()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid      uuid := auth.uid();
  v_user     auth.users;
  v_profile  public.user_profiles;
  v_username text;
  v_display  text;
  v_role_id  uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_profile FROM public.user_profiles WHERE id = v_uid;
  IF FOUND THEN
    RETURN to_jsonb(v_profile);
  END IF;

  SELECT * INTO v_user FROM auth.users WHERE id = v_uid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Account not found' USING ERRCODE = '42501';
  END IF;

  v_display := COALESCE(NULLIF(btrim(v_user.raw_user_meta_data->>'full_name'), ''),
                        NULLIF(btrim(v_user.raw_user_meta_data->>'name'), ''),
                        NULLIF(split_part(COALESCE(v_user.email, ''), '@', 1), ''),
                        'Customer');
  v_username := lower(regexp_replace(split_part(COALESCE(v_user.email, ''), '@', 1), '[^a-z0-9]', '', 'g'));
  IF v_username = '' OR EXISTS (SELECT 1 FROM public.user_profiles WHERE username = v_username) THEN
    v_username := COALESCE(NULLIF(v_username, ''), 'user') || '_' || substring(v_uid::text FROM 1 FOR 8);
  END IF;

  INSERT INTO public.user_profiles (id, username, display_name, role_version, is_verified, created_at, updated_at)
  VALUES (v_uid, v_username, v_display, 1, false, now(), now())
  ON CONFLICT (id) DO NOTHING;

  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = v_uid AND is_active) THEN
    SELECT id INTO v_role_id FROM public.roles WHERE name = 'customer' LIMIT 1;
    IF v_role_id IS NOT NULL THEN
      INSERT INTO public.user_roles (user_id, role_id) VALUES (v_uid, v_role_id) ON CONFLICT (user_id, role_id) DO NOTHING;
    END IF;
  END IF;

  SELECT * INTO v_profile FROM public.user_profiles WHERE id = v_uid;
  RETURN to_jsonb(v_profile);
END;
$$;
REVOKE ALL ON FUNCTION public.ensure_my_profile_v1() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_my_profile_v1() TO authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- 9. QA S-08: stylist override budget. The monthly reset only happened inside the override-REQUEST rpc, so a
--    stylist who never requested one kept "Resets: Jul 1, 2026" on the dashboard in November. Same rule as the
--    request rpc (counter to 0, next reset = first of next month), exposed as a per-stylist call the dashboard
--    makes, plus a one-time roll of every budget that is already past due. Idempotent.
-- ---------------------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.roll_my_override_budget_v1()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_rows integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  UPDATE public.stylist_override_budgets
     SET current_month_overrides = 0,
         budget_reset_at = date_trunc('month', now() + interval '1 month'),
         updated_at = now()
   WHERE stylist_user_id = auth.uid() AND budget_reset_at <= now();
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN jsonb_build_object('rolled', v_rows > 0);
END;
$$;
REVOKE ALL ON FUNCTION public.roll_my_override_budget_v1() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.roll_my_override_budget_v1() TO authenticated;

UPDATE public.stylist_override_budgets
   SET current_month_overrides = 0,
       budget_reset_at = date_trunc('month', now() + interval '1 month'),
       updated_at = now()
 WHERE budget_reset_at <= now();

COMMIT;
