/**
 * Money + number display for the admin pages (Build A item 11, 2 Dec 2026).
 *
 * Why: the payouts / dashboard / revenue pages did `(cents / 100).toLocaleString()` straight on database values.
 * A null, an undefined or a missing field prints "NaN", and a stray negative prints "-NPR 20". These helpers make
 * every figure a real, non-negative whole number — or a dash when the value genuinely is not there.
 */

/** A finite number or null. Strings from numeric columns ("1200") are accepted. */
export function toFiniteNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Cents → "NPR 12,345" (whole rupees). Missing / non-numeric → "—". Negative → clamped to 0 (these are totals, never debts). */
export function nprFromCents(cents: unknown): string {
  const n = toFiniteNumber(cents);
  if (n === null) return '—';
  return `NPR ${Math.round(Math.max(0, n) / 100).toLocaleString('en-IN')}`;
}

/** Same, but a missing value counts as zero — only for sums where "nothing" really is zero. */
export function sumCents(values: Array<unknown>): number {
  return values.reduce<number>((acc, v) => acc + Math.max(0, toFiniteNumber(v) ?? 0), 0);
}

/** A count for display: missing / negative / non-numeric → "—" / 0. */
export function countOrDash(v: unknown): string {
  const n = toFiniteNumber(v);
  return n === null ? '—' : Math.max(0, Math.round(n)).toLocaleString('en-IN');
}

/** Nepal-time date for lists. Invalid → "—". */
export function formatKtmDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kathmandu' }).format(d);
}
