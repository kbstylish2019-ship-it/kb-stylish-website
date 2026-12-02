import { aggregateVendorSales, ktmDayOf, type OrderItemRow } from '../vendorAnalytics';

const now = new Date('2026-12-02T10:00:00Z'); // 15:45 on 2 Dec in Nepal
const item = (o: Partial<OrderItemRow>): OrderItemRow => ({
  order_id: 'o1', product_id: 'p1', product_name: 'Oil', quantity: 1, total_price_cents: 10000,
  fulfillment_status: 'delivered', created_at: '2026-12-02T05:00:00Z', ...o,
});

describe('aggregateVendorSales', () => {
  it('sums revenue and units, counts distinct orders, computes the average order', () => {
    const s = aggregateVendorSales(
      [item({ order_id: 'o1', quantity: 2, total_price_cents: 20000 }), item({ order_id: 'o1', product_id: 'p2', product_name: 'Comb', total_price_cents: 5000 }), item({ order_id: 'o2', total_price_cents: 15000 })],
      30, now,
    );
    expect(s.revenueCents).toBe(40000);
    expect(s.unitsSold).toBe(4);
    expect(s.ordersCount).toBe(2);
    expect(s.averageOrderCents).toBe(20000);
  });

  it('keeps cancelled / returned / refunded items out of revenue but reports them', () => {
    const s = aggregateVendorSales([item({}), item({ order_id: 'o2', fulfillment_status: 'cancelled', total_price_cents: 7000 }), item({ order_id: 'o3', fulfillment_status: 'refunded', total_price_cents: 3000 })], 30, now);
    expect(s.revenueCents).toBe(10000);
    expect(s.ordersCount).toBe(1);
    expect(s.lostItems).toBe(2);
    expect(s.lostCents).toBe(10000);
    expect(s.byStatus.find((x) => x.status === 'cancelled')?.count).toBe(1);
  });

  it('ranks best sellers by revenue with their share', () => {
    const s = aggregateVendorSales([item({ product_id: 'a', product_name: 'A', total_price_cents: 30000 }), item({ order_id: 'o2', product_id: 'b', product_name: 'B', total_price_cents: 10000 })], 30, now);
    expect(s.topProducts.map((p) => p.name)).toEqual(['A', 'B']);
    expect(s.topProducts[0].sharePct).toBe(75);
  });

  it('zero-fills the day series, oldest first, ending today in Nepal time', () => {
    const s = aggregateVendorSales([item({ created_at: '2026-11-30T05:00:00Z', total_price_cents: 9900 })], 7, now);
    expect(s.daily).toHaveLength(7);
    expect(s.daily[0].day).toBe('2026-11-26');
    expect(s.daily[6].day).toBe('2026-12-02');
    expect(s.daily.find((d) => d.day === '2026-11-30')?.revenueCents).toBe(9900);
    expect(s.daily.filter((d) => d.revenueCents === 0)).toHaveLength(6);
  });

  it('an empty result is all zeros, not NaN', () => {
    const s = aggregateVendorSales([], 30, now);
    expect(s).toMatchObject({ revenueCents: 0, ordersCount: 0, averageOrderCents: 0, lostItems: 0 });
    expect(s.topProducts).toEqual([]);
  });

  it('puts an order placed at 23:30 UTC on the next Nepal day', () => {
    expect(ktmDayOf('2026-12-01T19:00:00Z')).toBe('2026-12-02');
  });
});
