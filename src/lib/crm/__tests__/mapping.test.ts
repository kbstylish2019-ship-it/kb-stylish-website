import {
  addDaysYmd,
  bookingActions,
  classifyRpcError,
  csvCell,
  customersToCsv,
  formatNpr,
  groupBookingsByDay,
  isValidCancelReason,
  ktmDay,
  ktmRange,
  mapBookingList,
  mapCustomer360,
  mapCustomerList,
  mapOverview,
  normalizeTag,
  weekStartYmd,
  type BookingRow,
} from '../mapping';

describe('classifyRpcError', () => {
  it('treats a missing function (migration not applied) as not_setup, not as an error', () => {
    expect(classifyRpcError({ code: 'PGRST202', message: 'Could not find the function public.crm_overview_v1' })).toBe('not_setup');
    expect(classifyRpcError({ code: '42883', message: 'function does not exist' })).toBe('not_setup');
    expect(classifyRpcError({ message: 'Could not find the function ... in the schema cache' })).toBe('not_setup');
    expect(classifyRpcError({ status: 404 })).toBe('not_setup');
  });
  it('maps permission failures to forbidden', () => {
    expect(classifyRpcError({ code: '42501', message: 'Access denied - admin role required' })).toBe('forbidden');
    expect(classifyRpcError({ status: 403 })).toBe('forbidden');
  });
  it('everything else is an error', () => {
    expect(classifyRpcError({ code: '57014', message: 'canceling statement due to statement timeout' })).toBe('error');
    expect(classifyRpcError(null)).toBe('error');
  });
});

describe('mapCustomerList', () => {
  const raw = {
    total: 2,
    limit: 25,
    offset: 0,
    rows: [
      {
        user_id: 'u1', display_name: 'Sita Sharma', email: 's@x.com', phone: '9841000000',
        joined_at: '2026-11-01T05:00:00Z', orders_count: 3, bookings_count: 2,
        total_spend_cents: '1250000', last_visit: '2026-11-20T06:00:00Z',
        current_stamps: 4, lifetime_stamps: 9, tags: ['vip', 'bridal'], follow_up_on: '2026-12-05',
      },
      { user_id: 'u2', display_name: null, email: 'ram@x.com' }, // sparse row: still maps, with zeros
    ],
  };

  it('maps the database snake_case payload to the UI model', () => {
    const m = mapCustomerList(raw)!;
    expect(m.total).toBe(2);
    expect(m.rows[0]).toMatchObject({
      userId: 'u1', name: 'Sita Sharma', phone: '9841000000', ordersCount: 3, bookingsCount: 2,
      totalSpendCents: 1250000, points: 4, lifetimePoints: 9, tags: ['vip', 'bridal'], followUpOn: '2026-12-05',
    });
  });
  it('coerces numeric strings and tolerates missing fields', () => {
    const r = mapCustomerList(raw)!.rows[1];
    expect(r).toMatchObject({ name: 'ram@x.com', ordersCount: 0, totalSpendCents: 0, points: 0, tags: [], phone: null, lastVisit: null });
  });
  it('returns null (= "the lookup failed") for a payload that is not a list — never an empty list', () => {
    expect(mapCustomerList(null)).toBeNull();
    expect(mapCustomerList({})).toBeNull();
    expect(mapCustomerList({ rows: 'oops' })).toBeNull();
    expect(mapCustomerList([])).toBeNull();
  });
  it('skips rows without a user id instead of rendering a broken link', () => {
    expect(mapCustomerList({ rows: [{ display_name: 'x' }] })!.rows).toHaveLength(0);
  });
});

describe('mapOverview', () => {
  it('maps counts and keeps a null repeat rate when there are no customers yet', () => {
    const o = mapOverview({
      today: { total: 3, pending: 1, confirmed: 1, in_progress: 0, completed: 1, cancelled: 0, no_show: 0 },
      today_bookings: [{ id: 'b1', start_time: '2026-12-02T04:15:00Z', status: 'confirmed', customer_name: 'Gita', service_name: 'Facial' }],
      new_customers_7d: 5, orders_pending: 2, orders_in_progress: 1,
      revenue_month_cents: 500000, revenue_month_bookings_cents: 300000, revenue_month_orders_cents: 200000,
      repeat_customers: 0, active_customers: 0, repeat_rate_pct: null, followups_due: 1,
    })!;
    expect(o.today.total).toBe(3);
    expect(o.todayBookings[0]).toMatchObject({ customerName: 'Gita', serviceName: 'Facial', stylistName: null });
    expect(o.repeatRatePct).toBeNull();
    expect(o.revenueMonthCents).toBe(500000);
  });
  it('rejects a payload without the today block', () => {
    expect(mapOverview({})).toBeNull();
    expect(mapOverview(null)).toBeNull();
  });
});

describe('mapCustomer360', () => {
  const raw = {
    found: true,
    profile: { user_id: 'u1', display_name: 'Sita', email: 's@x.com', phone: '98', roles: ['customer', 'vendor'], addresses: [{ id: 'a', street_address: 'Thamel', city: 'Kathmandu', is_default: true }] },
    totals: { orders_count: 2, order_spend_cents: 100, bookings_count: 3, bookings_completed: 2, no_shows: 1, booking_spend_cents: 50, last_visit: '2026-11-01T00:00:00Z' },
    orders: [{ id: 'o1', order_number: 'KB-1', status: 'delivered', total_cents: 100 }],
    bookings: [{ id: 'b1', start_time: '2026-11-01T00:00:00Z', status: 'completed', price_cents: 50, service_name: 'Cut' }],
    loyalty: { is_active: true, stamps_required: 5, current_stamps: 3, lifetime_stamps: 8, rewards: [{ status: 'available' }, { status: 'redeemed' }, { status: 'redeemed' }], ledger: [{ event_type: 'earn', stamps_delta: 1 }] },
    referral: { code: 'KB-AB12CD', referred_by: { user_id: 'u9', display_name: 'Mina', rewarded_at: '2026-11-02' }, referred: { claimed: 3, converted: 1 } },
    notes: [{ id: 'n1', body: 'Prefers Sunita', author_name: 'Ajeet', created_at: '2026-11-03T00:00:00Z' }],
    tags: ['vip'],
    follow_up: { follow_up_on: '2026-12-10', note: 'call' },
  };
  it('maps every section and derives totals/vouchers', () => {
    const c = mapCustomer360(raw)!;
    expect(c.totals.totalSpendCents).toBe(150);
    expect(c.loyalty).toMatchObject({ currentStamps: 3, vouchersAvailable: 1, vouchersRedeemed: 2 });
    expect(c.referral).toMatchObject({ code: 'KB-AB12CD', claimed: 3, converted: 1, referredBy: { name: 'Mina', rewarded: true } });
    expect(c.notes[0]).toMatchObject({ body: 'Prefers Sunita', authorName: 'Ajeet' });
    expect(c.followUp).toEqual({ on: '2026-12-10', note: 'call' });
    expect(c.profile.addresses[0]).toMatchObject({ street: 'Thamel', isDefault: true });
  });
  it('returns null when the customer was not found or the shape is wrong', () => {
    expect(mapCustomer360({ found: false })).toBeNull();
    expect(mapCustomer360(null)).toBeNull();
    expect(mapCustomer360({ found: true })).toBeNull();
  });
  it('treats an absent follow-up as null', () => {
    expect(mapCustomer360({ ...raw, follow_up: null })!.followUp).toBeNull();
  });
});

describe('csv export', () => {
  it('escapes quotes, commas and newlines', () => {
    expect(csvCell('Sita, "Rani"')).toBe('"Sita, ""Rani"""');
    expect(csvCell('a\nb')).toBe('"a\nb"');
    expect(csvCell(null)).toBe('');
    expect(csvCell(12.5)).toBe('12.5');
  });
  it('neutralises spreadsheet formulas typed into a name', () => {
    expect(csvCell('=HYPERLINK("http://evil","x")')).toBe(`"'=HYPERLINK(""http://evil"",""x"")"`);
    expect(csvCell('+977 984')).toBe("'+977 984");
    expect(csvCell('@sum')).toBe("'@sum");
  });
  it('writes a header, one line per customer, rupees not cents, and a BOM', () => {
    const rows = mapCustomerList({ rows: [{ user_id: 'u1', display_name: 'Sita', email: 's@x.com', phone: '98', joined_at: '2026-11-01T05:00:00Z', total_spend_cents: 125050, tags: ['a', 'b'] }] })!.rows;
    const csv = customersToCsv(rows);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const lines = csv.slice(1).trim().split('\r\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe('Name,Phone,Email,Joined,Orders,Bookings,Total spent (NPR),Last visit,Loyalty stamps,Tags,Follow up on');
    expect(lines[1]).toBe('Sita,98,s@x.com,2026-11-01,0,0,1250.5,,0,a; b,');
  });
});

describe('formatNpr', () => {
  it('formats cents as rupees with Indian grouping', () => {
    expect(formatNpr(0)).toBe('NPR 0');
    expect(formatNpr(123456700)).toBe('NPR 12,34,567');
    expect(formatNpr(150)).toBe('NPR 1.50');
    expect(formatNpr(null)).toBe('NPR 0');
  });
});

describe('Kathmandu date helpers', () => {
  it('buckets an instant into the Kathmandu day (UTC+5:45), not the UTC day', () => {
    expect(ktmDay('2026-12-01T19:00:00Z')).toBe('2026-12-02'); // 00:45 next day in Nepal
    expect(ktmDay('2026-12-01T18:00:00Z')).toBe('2026-12-01'); // 23:45
  });
  it('builds midnight-to-midnight ranges in Nepal time', () => {
    expect(ktmRange('2026-12-02', 1)).toEqual({ from: '2026-12-01T18:15:00.000Z', to: '2026-12-02T18:15:00.000Z' });
    expect(ktmRange('2026-12-02', 7).to).toBe('2026-12-08T18:15:00.000Z');
  });
  it('does calendar arithmetic and finds the Monday', () => {
    expect(addDaysYmd('2026-12-31', 1)).toBe('2027-01-01');
    expect(weekStartYmd('2026-12-02')).toBe('2026-11-30'); // Wed -> Mon
    expect(weekStartYmd('2026-11-30')).toBe('2026-11-30');
    expect(weekStartYmd('2026-12-06')).toBe('2026-11-30'); // Sun -> previous Mon
  });
});

describe('bookingActions mirrors the database state machine', () => {
  const now = new Date('2026-12-02T10:00:00Z');
  const past = '2026-12-02T08:00:00Z';
  const future = '2026-12-02T12:00:00Z';
  const names = (s: string, t: string) => bookingActions(s, t, now).map((a) => a.status);

  it('pending can be confirmed or cancelled', () => expect(names('pending', future)).toEqual(['confirmed', 'cancelled']));
  it('confirmed in the future can only be cancelled (db refuses done/no-show before the time)', () =>
    expect(names('confirmed', future)).toEqual(['cancelled']));
  it('confirmed in the past can be done, no-show or cancelled', () => expect(names('confirmed', past)).toEqual(['completed', 'no_show', 'cancelled']));
  it('in progress can be done or cancelled', () => expect(names('in_progress', past)).toEqual(['completed', 'cancelled']));
  it('final states offer nothing', () => {
    for (const s of ['completed', 'cancelled', 'no_show']) expect(names(s, past)).toEqual([]);
  });
  it('cancelling needs a reason of 3+ characters', () => {
    expect(bookingActions('pending', future, now).find((a) => a.status === 'cancelled')!.needsReason).toBe(true);
    expect(isValidCancelReason('  ab ')).toBe(false);
    expect(isValidCancelReason('no show call')).toBe(true);
  });
});

describe('mapBookingList / groupBookingsByDay', () => {
  const rows = [
    { id: 'b2', start_time: '2026-12-02T09:00:00Z', end_time: '2026-12-02T10:00:00Z', status: 'confirmed', price_cents: 400000, paid: true, customer_name: 'B' },
    { id: 'b1', start_time: '2026-12-01T19:30:00Z', end_time: '2026-12-01T20:30:00Z', status: 'pending', price_cents: 100, customer_name: 'A' },
    { id: 'b3', start_time: '2026-12-01T05:00:00Z', end_time: '2026-12-01T06:00:00Z', status: 'completed', price_cents: 100, customer_name: 'C' },
  ];
  it('maps and groups by Nepal calendar day, ordered', () => {
    const list = mapBookingList({ total: 3, limit: 500, rows })!;
    expect(list.rows[0]).toMatchObject({ id: 'b2', paid: true, priceCents: 400000, customerName: 'B', branchName: null });
    const g = groupBookingsByDay(list.rows);
    // b1 is 01:15 on 2 Dec in Nepal -> same day as b2
    expect(g.map((x) => x.day)).toEqual(['2026-12-01', '2026-12-02']);
    expect(g[1].rows.map((r: BookingRow) => r.id)).toEqual(['b1', 'b2']);
  });
  it('returns null for a payload that is not a list', () => {
    expect(mapBookingList({ total: 1 })).toBeNull();
    expect(mapBookingList(undefined)).toBeNull();
  });
});

describe('normalizeTag (must match crm_set_tags_v1)', () => {
  it('trims, lowercases, strips commas and caps at 30', () => {
    expect(normalizeTag('  VIP, Bridal ')).toBe('vip  bridal');
    expect(normalizeTag('x'.repeat(40))).toHaveLength(30);
    expect(normalizeTag('   ')).toBe('');
  });
});
