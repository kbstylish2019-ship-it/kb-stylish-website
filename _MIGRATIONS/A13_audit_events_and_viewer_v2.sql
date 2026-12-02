-- A13 (2 Dec 2026, Build A item 13): audit log gets data-access + security events and actor/action filters.
-- Idempotent. Apply with the head chat. The app fails soft until this is applied: logAuditEvent() swallows a
-- missing function, and the viewer falls back to the old get_audit_logs RPC (no actor/action filters, old role rules).

-- 1. Why: the old CHECK only allowed 6 service-engine target types, so a CRM / support / export / sign-in event
--    could never be stored. Free-text target_type (validated in log_audit_event) replaces it.
DO $$
DECLARE c text;
BEGIN
  FOR c IN SELECT conname FROM pg_constraint
           WHERE conrelid = 'private.service_management_log'::regclass AND contype = 'c'
             AND pg_get_constraintdef(oid) ILIKE '%target_type%'
  LOOP
    EXECUTE format('ALTER TABLE private.service_management_log DROP CONSTRAINT %I', c);
  END LOOP;
END $$;

CREATE INDEX IF NOT EXISTS idx_service_mgmt_log_action ON private.service_management_log (action, created_at DESC);

-- 2. Writer. Actor is ALWAYS auth.uid() (nobody can log as someone else). Action/category/severity are validated and
--    details capped at 4 KB so a signed-in user cannot use this to stuff the table.
CREATE OR REPLACE FUNCTION public.log_audit_event(
  p_action TEXT,
  p_category TEXT,
  p_severity TEXT DEFAULT 'info',
  p_target_type TEXT DEFAULT NULL,
  p_target_id UUID DEFAULT NULL,
  p_details JSONB DEFAULT NULL
) RETURNS BIGINT
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = 'private', 'public', 'auth', 'pg_temp'
AS $$
DECLARE v_id BIGINT;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  IF p_action IS NULL OR p_action !~ '^[a-z][a-z0-9_]{2,59}$' THEN RAISE EXCEPTION 'Invalid action' USING ERRCODE = '22023'; END IF;
  IF p_category NOT IN ('governance','security','data_access','configuration') THEN RAISE EXCEPTION 'Invalid category' USING ERRCODE = '22023'; END IF;
  IF p_severity NOT IN ('info','warning','critical') THEN RAISE EXCEPTION 'Invalid severity' USING ERRCODE = '22023'; END IF;
  IF p_target_type IS NOT NULL AND p_target_type !~ '^[a-z][a-z0-9_]{1,39}$' THEN RAISE EXCEPTION 'Invalid target type' USING ERRCODE = '22023'; END IF;
  IF p_details IS NOT NULL AND length(p_details::text) > 4096 THEN p_details := jsonb_build_object('truncated', true); END IF;

  INSERT INTO private.service_management_log (admin_user_id, action, target_id, target_type, severity, category, details)
  VALUES (auth.uid(), p_action, p_target_id, p_target_type, p_severity, p_category, p_details)
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.log_audit_event(TEXT,TEXT,TEXT,TEXT,UUID,JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_audit_event(TEXT,TEXT,TEXT,TEXT,UUID,JSONB) TO authenticated;

-- 3. Reader v2. Differences from get_audit_logs: (a) requester must BE auth.uid() (v1 trusted the parameter);
--    (b) actor + action text filters; (c) admins now see ALL categories except their own actions, with details
--    redacted only for 'security' rows; auditors unchanged; super auditors see everything incl. their own.
CREATE OR REPLACE FUNCTION public.get_audit_logs_v2(
  p_requesting_user_id UUID,
  p_category TEXT DEFAULT NULL,
  p_severity TEXT DEFAULT NULL,
  p_start_date TIMESTAMPTZ DEFAULT NULL,
  p_end_date TIMESTAMPTZ DEFAULT NULL,
  p_actor TEXT DEFAULT NULL,
  p_action TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 50,
  p_offset INTEGER DEFAULT 0
) RETURNS TABLE(
  id BIGINT, admin_user_id UUID, admin_email TEXT, admin_display_name TEXT, action TEXT, target_id UUID,
  target_type TEXT, severity TEXT, category TEXT, details JSONB, ip_address INET, user_agent TEXT,
  created_at TIMESTAMPTZ, total_count BIGINT)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = 'private', 'public', 'auth', 'pg_temp'
AS $$
DECLARE v_admin BOOLEAN; v_aud BOOLEAN; v_sup BOOLEAN; v_actor TEXT; v_act TEXT;
BEGIN
  IF p_requesting_user_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501'; END IF;
  v_admin := public.user_has_role(p_requesting_user_id, 'admin');
  v_aud := public.user_has_role(p_requesting_user_id, 'auditor');
  v_sup := public.user_has_role(p_requesting_user_id, 'super_auditor');
  IF NOT (v_admin OR v_aud OR v_sup) THEN RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501'; END IF;
  IF p_category IS NOT NULL AND p_category NOT IN ('governance','security','data_access','configuration') THEN RAISE EXCEPTION 'Invalid category' USING ERRCODE = '22023'; END IF;
  IF p_severity IS NOT NULL AND p_severity NOT IN ('info','warning','critical') THEN RAISE EXCEPTION 'Invalid severity' USING ERRCODE = '22023'; END IF;
  IF p_limit < 1 OR p_limit > 200 THEN RAISE EXCEPTION 'Limit must be between 1 and 200' USING ERRCODE = '22003'; END IF;
  IF p_offset < 0 THEN RAISE EXCEPTION 'Offset must be >= 0' USING ERRCODE = '22003'; END IF;
  -- escape LIKE wildcards so "100%" searches literally
  v_actor := NULLIF(btrim(replace(replace(replace(coalesce(p_actor,''),'\','\\'),'%','\%'),'_','\_')),'');
  v_act   := NULLIF(btrim(replace(replace(replace(coalesce(p_action,''),'\','\\'),'%','\%'),'_','\_')),'');

  RETURN QUERY
  WITH f AS (
    SELECT sml.*, au.email::TEXT AS em, up.display_name AS dn
    FROM private.service_management_log sml
    LEFT JOIN auth.users au ON au.id = sml.admin_user_id
    LEFT JOIN public.user_profiles up ON up.id = sml.admin_user_id
    WHERE (p_category IS NULL OR sml.category = p_category)
      AND (p_severity IS NULL OR sml.severity = p_severity)
      AND (p_start_date IS NULL OR sml.created_at >= p_start_date)
      AND (p_end_date IS NULL OR sml.created_at <= p_end_date)
      AND (v_act IS NULL OR sml.action ILIKE '%' || v_act || '%')
      AND (v_actor IS NULL OR au.email ILIKE '%' || v_actor || '%' OR up.display_name ILIKE '%' || v_actor || '%')
      AND (v_sup OR sml.admin_user_id <> p_requesting_user_id)
  ), page AS (SELECT * FROM f ORDER BY f.created_at DESC LIMIT p_limit OFFSET p_offset),
  t AS (SELECT COUNT(*) AS c FROM f)
  SELECT p.id, p.admin_user_id, p.em, p.dn, p.action, p.target_id, p.target_type, p.severity, p.category,
         CASE WHEN v_sup OR v_aud THEN p.details WHEN p.category <> 'security' THEN p.details ELSE NULL END,
         p.ip_address, p.user_agent, p.created_at, t.c
  FROM page p CROSS JOIN t ORDER BY p.created_at DESC;
END $$;
REVOKE ALL ON FUNCTION public.get_audit_logs_v2(UUID,TEXT,TEXT,TIMESTAMPTZ,TIMESTAMPTZ,TEXT,TEXT,INTEGER,INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_audit_logs_v2(UUID,TEXT,TEXT,TIMESTAMPTZ,TIMESTAMPTZ,TEXT,TEXT,INTEGER,INTEGER) TO authenticated;

-- Supabase default privileges grant anon EXECUTE on new public functions; take it back explicitly.
REVOKE EXECUTE ON FUNCTION public.log_audit_event(TEXT,TEXT,TEXT,TEXT,UUID,JSONB) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_audit_logs_v2(UUID,TEXT,TEXT,TIMESTAMPTZ,TIMESTAMPTZ,TEXT,TEXT,INTEGER,INTEGER) FROM anon;
