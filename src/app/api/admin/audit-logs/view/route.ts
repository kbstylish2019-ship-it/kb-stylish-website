import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

type Category = 'governance' | 'security' | 'data_access' | 'configuration';
type Severity = 'info' | 'warning' | 'critical';

const CATEGORIES = ['governance', 'security', 'data_access', 'configuration'];
const SEVERITIES = ['info', 'warning', 'critical'];

interface AuditLogRaw {
  id: number;
  admin_user_id: string;
  admin_email: string | null;
  admin_display_name: string | null;
  action: string;
  target_id: string | null;
  target_type: string | null;
  severity: Severity;
  category: Category;
  details: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  total_count: number;
}

const bad = (error: string) => NextResponse.json({ success: false, error, code: 'VALIDATION_ERROR' }, { status: 400 });

/**
 * POST /api/admin/audit-logs/view
 * Reads private.service_management_log through get_audit_logs_v2 (actor + action filters, data-access and
 * security events). Item 13, 2 Dec 2026: if migration A13 is not applied yet (function missing) it falls back
 * to the original get_audit_logs RPC and says `legacy: true`, so the page keeps working in the meantime.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const category = typeof body.category === 'string' ? body.category : undefined;
    const severity = typeof body.severity === 'string' ? body.severity : undefined;
    const startDate = typeof body.startDate === 'string' ? body.startDate : undefined;
    const endDate = typeof body.endDate === 'string' ? body.endDate : undefined;
    const actor = typeof body.actor === 'string' ? body.actor.trim().slice(0, 80) : '';
    const action = typeof body.action === 'string' ? body.action.trim().slice(0, 60) : '';
    const limit = Number.isInteger(body.limit) ? body.limit : 50;
    const offset = Number.isInteger(body.offset) ? body.offset : 0;

    if (category && !CATEGORIES.includes(category)) return bad('Invalid category');
    if (severity && !SEVERITIES.includes(severity)) return bad('Invalid severity');
    if (limit < 1 || limit > 200) return bad('Limit must be between 1 and 200');
    if (offset < 0) return bad('Offset must be >= 0');
    if (startDate && isNaN(new Date(startDate).getTime())) return bad('Invalid start date');
    if (endDate && isNaN(new Date(endDate).getTime())) return bad('Invalid end date');
    if (startDate && endDate && new Date(endDate) < new Date(startDate)) return bad('The end date is before the start date');

    const supabase = await createClient();
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ success: false, error: 'Please sign in again', code: 'AUTH_REQUIRED' }, { status: 401 });
    }

    const [{ data: isAdmin }, { data: isAuditor }, { data: isSuper }] = await Promise.all([
      supabase.rpc('user_has_role', { user_uuid: user.id, role_name: 'admin' }),
      supabase.rpc('user_has_role', { user_uuid: user.id, role_name: 'auditor' }),
      supabase.rpc('user_has_role', { user_uuid: user.id, role_name: 'super_auditor' }),
    ]);
    if (!isAdmin && !isAuditor && !isSuper) {
      return NextResponse.json({ success: false, error: 'Admin, Auditor or Super Auditor access required', code: 'FORBIDDEN' }, { status: 403 });
    }
    const userRole = isSuper ? 'super_auditor' : isAuditor ? 'auditor' : 'admin';

    let legacy = false;
    let res = await supabase.rpc('get_audit_logs_v2', {
      p_requesting_user_id: user.id,
      p_category: category || null,
      p_severity: severity || null,
      p_start_date: startDate || null,
      p_end_date: endDate || null,
      p_actor: actor || null,
      p_action: action || null,
      p_limit: limit,
      p_offset: offset,
    });

    // 42883 = undefined_function (Postgres); PGRST202 = function not in PostgREST's schema cache.
    if (res.error && (res.error.code === '42883' || res.error.code === 'PGRST202')) {
      legacy = true;
      res = await supabase.rpc('get_audit_logs', {
        p_requesting_user_id: user.id,
        p_category: category || null,
        p_severity: severity || null,
        p_start_date: startDate || null,
        p_end_date: endDate || null,
        p_limit: limit,
        p_offset: offset,
      });
    }

    if (res.error) {
      console.error('Audit logs fetch error:', res.error);
      if (res.error.code === '42501') {
        return NextResponse.json({ success: false, error: 'You do not have permission to view these logs', code: 'UNAUTHORIZED' }, { status: 403 });
      }
      return NextResponse.json({ success: false, error: 'Could not load the audit logs', code: 'DATABASE_ERROR' }, { status: 500 });
    }

    const logs: AuditLogRaw[] = Array.isArray(res.data) ? (res.data as AuditLogRaw[]) : [];
    const totalCount = logs.length > 0 ? Number(logs[0].total_count) || 0 : 0;

    return NextResponse.json({
      success: true,
      logs: logs.map((l) => ({
        id: l.id,
        adminUserId: l.admin_user_id,
        adminEmail: l.admin_email,
        adminDisplayName: l.admin_display_name,
        action: l.action,
        targetId: l.target_id,
        targetType: l.target_type,
        severity: l.severity,
        category: l.category,
        details: l.details,
        ipAddress: l.ip_address,
        userAgent: l.user_agent,
        createdAt: l.created_at,
      })),
      totalCount,
      currentPage: Math.floor(offset / limit) + 1,
      totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      userRole,
      legacy,
    });
  } catch (error) {
    console.error('API error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error', code: 'INTERNAL_ERROR' }, { status: 500 });
  }
}
