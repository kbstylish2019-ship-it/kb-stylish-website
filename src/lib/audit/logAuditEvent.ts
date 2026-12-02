/**
 * Fail-soft audit event writer (Build A item 13, 2 Dec 2026).
 *
 * Calls public.log_audit_event (migration A13). Until that migration is applied the RPC does not exist; this helper
 * then returns false and NEVER throws, so logging can be added to any admin route without risking the request itself.
 * Do not put emails, phone numbers or other PII in `details` — log ids and counts.
 */
export type AuditCategory = 'governance' | 'security' | 'data_access' | 'configuration';
export type AuditSeverity = 'info' | 'warning' | 'critical';

export interface AuditEvent {
  action: string; // snake_case, e.g. 'crm_customer_viewed'
  category: AuditCategory;
  severity?: AuditSeverity;
  targetType?: string;
  targetId?: string | null;
  details?: Record<string, unknown>;
}

// Minimal shape so both the SSR client and test doubles fit.
type RpcClient = { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ error: unknown }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function logAuditEvent(supabase: RpcClient, ev: AuditEvent): Promise<boolean> {
  try {
    const { error } = await supabase.rpc('log_audit_event', {
      p_action: ev.action,
      p_category: ev.category,
      p_severity: ev.severity ?? 'info',
      p_target_type: ev.targetType ?? null,
      // target_id is a uuid column: a non-uuid id would fail the insert, so drop it rather than lose the event.
      p_target_id: ev.targetId && UUID.test(ev.targetId) ? ev.targetId : null,
      p_details: ev.details ?? null,
    });
    return !error;
  } catch {
    return false;
  }
}
