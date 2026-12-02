import { createClient } from '@/lib/supabase/client';
import { classifyRpcError } from '@/lib/crm/mapping';

export type MutateResult<T> = { ok: true; data: T } | { ok: false; message: string };

/**
 * Browser-side call to an admin CRM RPC (the user's session; Postgres does the admin check).
 * Returns a plain-language message instead of throwing so a form can show it under the button.
 */
export async function crmMutate<T = Record<string, unknown>>(fn: string, args: Record<string, unknown>): Promise<MutateResult<T>> {
  try {
    const { data, error } = await createClient().rpc(fn, args);
    if (error) {
      const kind = classifyRpcError({ code: error.code, message: error.message, status: (error as { status?: number }).status });
      if (kind === 'not_setup') return { ok: false, message: 'The CRM is still being set up. Please try again later.' };
      if (kind === 'forbidden') return { ok: false, message: "You don't have permission to do that." };
      return { ok: false, message: 'Something went wrong. Please try again.' };
    }
    // RPCs that validate input return {success:false, error} rather than raising.
    if (data && typeof data === 'object' && (data as { success?: unknown }).success === false) {
      const m = (data as { error?: unknown }).error;
      return { ok: false, message: typeof m === 'string' && m ? m : 'That did not work. Please try again.' };
    }
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, message: 'Network problem. Check your connection and try again.' };
  }
}

/** Booking-status errors in words the owner understands (codes come from update_booking_status). */
export function bookingErrorMessage(code: string | undefined, fallback: string): string {
  switch (code) {
    case 'INVALID_TRANSITION':
      return 'This booking can no longer be changed that way — it may already be done or cancelled. Refresh the page.';
    case 'INVALID_TIMING':
      return "Too early: a booking can only be marked done (or no-show) once its time has passed.";
    case 'REASON_REQUIRED':
      return 'Please type a reason (at least 3 letters) so the customer record is clear.';
    case 'NOT_FOUND':
      return 'That booking no longer exists. Refresh the page.';
    case 'CONCURRENT_UPDATE':
      return 'Someone else just changed this booking. Refresh the page and look again.';
    default:
      return fallback;
  }
}
