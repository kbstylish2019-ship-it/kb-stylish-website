// Auth wording + redirect safety helpers for the web login / sign-up / reset screens.
//
// 2026-11-30 (QA W-25, W-19). Supabase returns developer-facing messages ("Invalid login
// credentials", raw "Failed to fetch"), and during the November outage (backend answering
// 5xx / 402) users got nothing actionable. This ports the mobile app's friendlyAuthError
// (kb_stylish_mobile/src/lib/auth/errors.ts) and adds the status-code cases mobile lacked.

export const SERVICE_UNAVAILABLE_MESSAGE =
  'KB Stylish is temporarily unavailable, please try again shortly.';

export const NETWORK_MESSAGE =
  'Could not reach KB Stylish. Check your internet connection and try again.';

type AuthLikeError = { message?: string; status?: number; name?: string } | null | undefined;

/** Map a Supabase auth error (or a thrown fetch failure) to wording a customer can act on. */
export function friendlyAuthError(error: AuthLikeError | unknown): string {
  const e = (error && typeof error === 'object' ? error : null) as AuthLikeError;
  const raw = (e?.message ?? (typeof error === 'string' ? error : '')) || '';
  const msg = raw.toLowerCase();
  const status = typeof e?.status === 'number' ? e.status : undefined;

  // Backend down / project paused / billing block: 5xx or 402. Checked first so an HTML
  // error body from a gateway is never shown to the user.
  if (status !== undefined && (status >= 500 || status === 402)) {
    return SERVICE_UNAVAILABLE_MESSAGE;
  }
  if (
    msg.includes('invalid login credentials') ||
    msg.includes('invalid credentials')
  ) {
    return 'That email and password do not match. Check them, or choose "Forgot password?" to reset.';
  }
  if (
    msg.includes('already registered') ||
    msg.includes('already been registered') ||
    msg.includes('user already exists')
  ) {
    return 'An account with this email already exists. Sign in instead, or reset your password.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Please confirm your email first. Check your inbox for the link we sent.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  if (
    msg.includes('network') ||
    msg.includes('fetch') ||
    msg.includes('timed out') ||
    msg.includes('timeout') ||
    e?.name === 'AuthRetryableFetchError' ||
    status === 0
  ) {
    return NETWORK_MESSAGE;
  }
  if (msg.includes('password') && (msg.includes('at least') || msg.includes('weak'))) {
    return 'Please choose a stronger password (at least 8 characters).';
  }
  if (msg.includes('same password') || msg.includes('different from the old password')) {
    return 'Please choose a password different from your current one.';
  }
  // Unknown but non-empty messages pass through (same as mobile); empty ones get a generic line.
  return raw || 'Something went wrong. Please try again.';
}

/**
 * Only same-site paths may be used as a post-login destination (QA W-19).
 * Accepts "/x", "/x?y=1#z"; rejects "https://evil", "//evil", "/\evil", "javascript:", "" and
 * anything with control characters or backslashes (browsers treat "\" like "/").
 */
export function safeRedirectPath(value: string | null | undefined, fallback = '/'): string {
  if (typeof value !== 'string' || value.length === 0) return fallback;
  if (!value.startsWith('/')) return fallback;
  if (value.startsWith('//')) return fallback;
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return fallback;
  return value;
}
