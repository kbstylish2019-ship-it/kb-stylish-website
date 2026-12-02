/**
 * Track-order helpers (item 6, 2 Dec 2026). Pure, so they are unit-tested.
 *
 * Real order numbers are 'ORD-' || YYYYMMDD || '-' || 5 digits (see process_order_with_occ in the migrations). Customers
 * type them from an SMS / screenshot, so we accept any spacing, case, missing 'ORD', missing dashes, even pasted
 * trailing punctuation: "ord 20261203 01234", "ORD-20261203-01234." and "2026120301234" all mean the same order.
 */

export const SUPPORT_PHONE_DISPLAY = '9801227448';
export const SUPPORT_PHONE_TEL = '+9779801227448';
export const SUPPORT_WHATSAPP = 'https://wa.me/9779801227448';

/** Returns the canonical ORD-YYYYMMDD-NNNNN, or null when the text cannot be an order number. */
export function normalizeOrderNumber(input: string | null | undefined): string | null {
  if (!input) return null;
  // Keep only letters and digits: drops spaces, dashes, underscores, dots and '#'.
  const compact = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const rest = compact.startsWith('ORD') ? compact.slice(3) : compact;
  if (!/^\d{13}$/.test(rest)) return null;
  return `ORD-${rest.slice(0, 8)}-${rest.slice(8)}`;
}

export type StepState = 'done' | 'current' | 'upcoming';
export interface TimelineStep {
  key: 'placed' | 'confirmed' | 'shipped' | 'delivered';
  label: string;
  /** What this step means, in plain words. */
  hint: string;
  date: string | null;
  state: StepState;
}

export interface TrackableOrder {
  status: string;
  created_at: string | null;
  confirmed_at?: string | null;
  shipped_at?: string | null;
  delivered_at?: string | null;
  canceled_at?: string | null;
  payment_method?: string | null;
}

const RANK: Record<string, number> = { pending: 0, confirmed: 1, processing: 1, shipped: 2, delivered: 3 };

export function isCanceled(status: string): boolean {
  return ['canceled', 'cancelled', 'refunded'].includes((status || '').toLowerCase());
}

/**
 * Four steps. A step is done when the order's status has reached it OR its timestamp is set (older orders sometimes
 * have the status but no timestamp, and the reverse). The first step that is not done is "current".
 * A cancelled/refunded order has no timeline: the page shows a banner instead.
 */
export function buildTimeline(order: TrackableOrder): TimelineStep[] {
  const status = (order.status || '').toLowerCase();
  const rank = RANK[status] ?? 0;
  const defs: Array<Pick<TimelineStep, 'key' | 'label' | 'hint'> & { at: string | null | undefined; min: number }> = [
    { key: 'placed', label: 'Order placed', hint: 'We have your order.', at: order.created_at, min: 0 },
    { key: 'confirmed', label: 'Confirmed', hint: 'The seller is getting it ready.', at: order.confirmed_at, min: 1 },
    { key: 'shipped', label: 'On the way', hint: 'Handed to our delivery rider.', at: order.shipped_at, min: 2 },
    { key: 'delivered', label: 'Delivered', hint: 'It reached you.', at: order.delivered_at, min: 3 },
  ];
  let currentAssigned = false;
  return defs.map((d) => {
    const done = rank >= d.min || Boolean(d.at);
    let state: StepState = 'upcoming';
    if (done) state = 'done';
    else if (!currentAssigned) {
      state = 'current';
      currentAssigned = true;
    }
    return { key: d.key, label: d.label, hint: d.hint, date: d.at ?? null, state };
  });
}

/** "What happens next" in one or two plain sentences. */
export function nextStepText(order: TrackableOrder): string {
  const status = (order.status || '').toLowerCase();
  const cod = (order.payment_method || '').toLowerCase() === 'cod';
  if (isCanceled(status)) {
    return status === 'refunded'
      ? 'This order was refunded. If you do not see the money yet, call or WhatsApp us and we will check it for you.'
      : 'This order was cancelled. If you did not ask for this, call or WhatsApp us and we will help.';
  }
  switch (status) {
    case 'delivered':
      return 'Your order has been delivered. If anything is wrong with it, call or WhatsApp us within 7 days.';
    case 'shipped':
      return cod
        ? 'Your parcel is with our rider. Keep the cash ready; you pay when it arrives.'
        : 'Your parcel is with our rider and should reach you soon. Please keep your phone on.';
    case 'confirmed':
    case 'processing':
      return 'The seller is packing your order. It moves to "On the way" once the rider picks it up.';
    default:
      return 'We have received your order and will confirm it shortly. You do not need to do anything.';
  }
}

/** Flags an open order older than 5 days (the delivery promise is 1-3 days in the Valley, so we never cry wolf). */
export function orderIsLate(order: TrackableOrder, now: number = Date.now()): boolean {
  const status = (order.status || '').toLowerCase();
  if (status === 'delivered' || isCanceled(status) || !order.created_at) return false;
  const created = Date.parse(order.created_at);
  return Number.isFinite(created) && now - created > 5 * 24 * 3600 * 1000;
}
