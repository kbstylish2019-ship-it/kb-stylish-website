/**
 * Personal friend/referral codes (QA W-08, 2 Dec 2026).
 *
 * private.get_or_create_referral_code() mints them as 'KB-' || upper(substr(md5(...), 1, 6)), so a real code is
 * always KB- followed by six upper-case hex characters (see supabase/migrations/20260705203304_...). Salon poster
 * codes live in kb_branches.referral_code and are checked FIRST on /join/<code>; this shape test only decides
 * whether a code that is not a salon is worth looking up as a friend code.
 */
export const REFERRAL_CODE_RE = /^KB-[0-9A-F]{6}$/;

export function looksLikeReferralCode(code: string): boolean {
  return REFERRAL_CODE_RE.test((code || '').trim().toUpperCase());
}

/**
 * Only the friend's first name is ever shown to whoever holds the link - never the full name, email or phone.
 * Returns null when there is nothing usable, so the page says "A friend" instead.
 */
export function inviterFirstName(displayName: string | null | undefined): string | null {
  const first = (displayName || '').trim().split(/\s+/)[0] || '';
  // Usernames like "user_3f2a" or emails are not names; do not show them.
  if (!first || first.includes('@') || /\d/.test(first) || first.length > 24) return null;
  return first.charAt(0).toUpperCase() + first.slice(1);
}
