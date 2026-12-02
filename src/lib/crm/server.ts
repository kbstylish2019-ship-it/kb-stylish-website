import { createClient } from '@/lib/supabase/server';
import { classifyRpcError, type RpcOutcome } from '@/lib/crm/mapping';

/**
 * Call an admin-only CRM RPC as the signed-in user (their JWT, so the database does the admin check).
 * Never throws: the outcome says whether the function is missing (migration not applied yet), the caller is not
 * an admin, or something else failed — so pages can render a calm state instead of crashing a deploy that went
 * out before the SQL did.
 */
export async function crmRpc<T = unknown>(fn: string, args: Record<string, unknown> = {}): Promise<RpcOutcome<T>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc(fn, args);
    if (error) {
      const kind = classifyRpcError({ code: error.code, message: error.message, status: (error as { status?: number }).status });
      if (kind === 'error') console.error(`[crm] rpc ${fn} failed:`, error.code, error.message);
      return kind === 'error' ? { status: 'error', message: error.message || 'Request failed' } : { status: kind };
    }
    return { status: 'ok', data: data as T };
  } catch (e) {
    console.error(`[crm] rpc ${fn} threw:`, e);
    return { status: 'error', message: e instanceof Error ? e.message : 'Request failed' };
  }
}

/**
 * Is the current request from an admin? Authority is the database (`user_has_role`), NOT the JWT's
 * user_metadata — user_metadata can be edited by the user themself via supabase.auth.updateUser().
 */
export async function getAdminAccess(): Promise<'admin' | 'guest' | 'not_admin'> {
  try {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return 'guest';
    const { data, error: roleError } = await supabase.rpc('user_has_role', { user_uuid: user.id, role_name: 'admin' });
    if (roleError) {
      console.error('[admin-guard] user_has_role failed:', roleError.message);
      return 'not_admin';
    }
    return data === true ? 'admin' : 'not_admin';
  } catch (e) {
    console.error('[admin-guard] threw:', e);
    return 'not_admin';
  }
}
