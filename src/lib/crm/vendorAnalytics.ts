/**
 * Vendor analytics aggregation — pure, tested. Input is the vendor's own order_items rows (RLS: "Vendors can view own
 * product orders"), output is what /vendor/analytics draws. Lives in lib/crm/ because the page owner may only add
 * new library files there.
 *
 * Revenue rule: items that were cancelled, returned or refunded are NOT revenue. They are counted separately so the
 * vendor can see them, instead of silently disappearing from the totals.
 */

export interface OrderItemRow {
  order_id: string;
  product_id: string | null;
  product_name: string | null;
  quantity: number | null;
  total_price_cents: number | null;
  fulfillment_status: string | null;
  created_at: string | null;
}

export interface VendorSales {
  revenueCents: number;
  unitsSold: number;
  ordersCount: number;
  averageOrderCents: number;
  lostItems: number;
  lostCents: number;
  byStatus: Array<{ status: string; count: number }>;
  topProducts: Array<{ productId: string; name: string; units: number; revenueCents: number; sharePct: number }>;
  /** one entry per calendar day (Kathmandu), oldest first, zero-filled so a quiet day shows as a gap, not a missing bar */
  daily: Array<{ day: string; revenueCents: number; orders: number }>;
}

const LOST = new Set(['cancelled', 'returned', 'refunded']);
const KTM_OFFSET_MS = (5 * 60 + 45) * 60 * 1000;

const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** Kathmandu calendar day "YYYY-MM-DD" of an ISO instant (fixed +05:45, Nepal has no DST). */
export function ktmDayOf(iso: string): string {
  return new Date(new Date(iso).getTime() + KTM_OFFSET_MS).toISOString().slice(0, 10);
}

export function aggregateVendorSales(items: OrderItemRow[], days: number, now: Date = new Date()): VendorSales {
  const ordersSeen = new Set<string>();
  const perProduct = new Map<string, { name: string; units: number; revenue: number }>();
  const perStatus = new Map<string, number>();
  const perDay = new Map<string, { revenue: number; orders: Set<string> }>();

  let revenue = 0;
  let units = 0;
  let lostItems = 0;
  let lostCents = 0;

  for (const it of items) {
    const status = it.fulfillment_status ?? 'pending';
    perStatus.set(status, (perStatus.get(status) ?? 0) + 1);
    const cents = n(it.total_price_cents);
    if (LOST.has(status)) {
      lostItems += 1;
      lostCents += cents;
      continue;
    }
    revenue += cents;
    units += n(it.quantity);
    ordersSeen.add(it.order_id);

    const pid = it.product_id ?? it.product_name ?? 'unknown';
    const p = perProduct.get(pid) ?? { name: it.product_name ?? 'Product', units: 0, revenue: 0 };
    p.units += n(it.quantity);
    p.revenue += cents;
    perProduct.set(pid, p);

    if (it.created_at) {
      const day = ktmDayOf(it.created_at);
      const d = perDay.get(day) ?? { revenue: 0, orders: new Set<string>() };
      d.revenue += cents;
      d.orders.add(it.order_id);
      perDay.set(day, d);
    }
  }

  const daily: VendorSales['daily'] = [];
  const todayMs = new Date(ktmDayOf(now.toISOString()) + 'T00:00:00Z').getTime();
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(todayMs - i * 86400000).toISOString().slice(0, 10);
    const d = perDay.get(day);
    daily.push({ day, revenueCents: d?.revenue ?? 0, orders: d?.orders.size ?? 0 });
  }

  const topProducts = [...perProduct.entries()]
    .map(([productId, p]) => ({
      productId,
      name: p.name,
      units: p.units,
      revenueCents: p.revenue,
      sharePct: revenue > 0 ? Math.round((p.revenue / revenue) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.revenueCents - a.revenueCents)
    .slice(0, 5);

  return {
    revenueCents: revenue,
    unitsSold: units,
    ordersCount: ordersSeen.size,
    averageOrderCents: ordersSeen.size > 0 ? Math.round(revenue / ordersSeen.size) : 0,
    lostItems,
    lostCents,
    byStatus: [...perStatus.entries()].map(([status, count]) => ({ status, count })).sort((a, b) => b.count - a.count),
    topProducts,
    daily,
  };
}
