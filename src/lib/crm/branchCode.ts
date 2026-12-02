/**
 * Salon (branch) referral codes — the human code printed on the QR poster ("No camera? Enter this salon code").
 *
 * W-AD3, 2 Dec 2026: 9+ of 23 salons had no code, so they had no poster. The database has NO function that
 * generates a branch code. The only generator ever written is the one-off backfill in
 * supabase/migrations/20260705203138_loyalty_acquisition_branch_codes.sql:
 *
 *     upper(regexp_replace(split_part(name, '_', 2), '[^a-zA-Z0-9]', '', 'g'))
 *
 * It only ran once (July 2026) and only for names shaped "KB Stylish_<Place>". Salons added later, and names
 * written "KB Stylish Kharibot" (space, no underscore), got NULL. This file is that same rule, ported to TS so the
 * admin "Generate code" button produces the same shape of code the existing salons already have, plus:
 *   - a name with no underscore falls back to the name minus a leading "KB Stylish" (so "KB Stylish Kharibot" ->
 *     KHARIBOT, not empty);
 *   - uniqueness is case-insensitive, matching the DB index kb_branches_referral_code_key (upper(referral_code)):
 *     a taken code gets a numeric suffix (TOKHA -> TOKHA2).
 */

/** The migration's rule: part after the first underscore, letters and digits only, upper-cased. */
export function baseBranchCode(name: string): string {
  const raw = name ?? '';
  const afterUnderscore = raw.includes('_') ? raw.split('_')[1] ?? '' : '';
  const source = afterUnderscore.trim() !== '' ? afterUnderscore : raw.replace(/^\s*kb\s*stylish[\s_-]*/i, '');
  return source.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

/**
 * A code for `name` that is not in `taken` (compared upper-case). Returns null when the name has no letters or
 * digits to build from — the caller must then say so, never write an empty code.
 */
export function pickBranchCode(name: string, taken: Iterable<string | null | undefined>): string | null {
  const base = baseBranchCode(name);
  if (!base) return null;
  const used = new Set<string>();
  for (const t of taken) if (t) used.add(t.toUpperCase());
  if (!used.has(base)) return base;
  for (let n = 2; n < 1000; n++) {
    const candidate = `${base}${n}`;
    if (!used.has(candidate)) return candidate;
  }
  return null;
}
