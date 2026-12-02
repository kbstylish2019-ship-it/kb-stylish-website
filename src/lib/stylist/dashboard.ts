/**
 * Stylist dashboard helpers (Build C, 2 Dec 2026) — pure functions so they can be unit-tested.
 *
 * Payment status comes from bookings.payment_intent_id. create-order-intent writes a prefix per method:
 *   pi_cod_…   -> cash on delivery / pay at the salon (most bookings)
 *   pi_esewa_… / pi_khalti_… / NPX merchantTxnId -> paid online
 * COD bookings DO carry a payment_intent_id, so "has an id" does NOT mean "paid" (the CRM migration got this wrong).
 * An empty / missing id is treated as "pay at salon": never tell a stylist a customer has paid unless we know.
 */

export type PaymentStatus = 'pay_at_salon' | 'paid_online';

export function paymentStatusFromIntent(paymentIntentId: string | null | undefined): PaymentStatus {
  const id = (paymentIntentId ?? '').trim();
  if (!id || id.startsWith('pi_cod_')) return 'pay_at_salon';
  return 'paid_online';
}

export const PAYMENT_WORDS: Record<PaymentStatus, string> = {
  pay_at_salon: 'Pay at salon',
  paid_online: 'Paid online',
};

/** A booking counts as "new" for 24 hours after the customer made it. */
export const NEW_BOOKING_HOURS = 24;

export function isNewBooking(createdAt: string | null | undefined, now: Date = new Date()): boolean {
  if (!createdAt) return false;
  const t = new Date(createdAt).getTime();
  if (Number.isNaN(t)) return false;
  const age = now.getTime() - t;
  return age >= 0 && age <= NEW_BOOKING_HOURS * 60 * 60 * 1000;
}

function sameLocalDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Split bookings into today (earliest first) and later (earliest first). Cancelled / no-show bookings are left out. */
export function groupByToday<T extends { startTime: string; status: string }>(
  bookings: T[],
  now: Date = new Date()
): { today: T[]; upcoming: T[] } {
  const live = bookings
    .filter((b) => b.status !== 'cancelled' && b.status !== 'no_show')
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  const today: T[] = [];
  const upcoming: T[] = [];
  for (const b of live) {
    const start = new Date(b.startTime);
    if (sameLocalDay(start, now)) today.push(b);
    else if (start.getTime() > now.getTime()) upcoming.push(b);
    // earlier than today: not an "upcoming" item, dropped
  }
  return { today, upcoming };
}
