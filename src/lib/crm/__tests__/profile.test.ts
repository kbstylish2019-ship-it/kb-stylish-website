import { mapLoyaltyStatus, mapOrders, pastOrderAddresses, profileFromAuthUser } from '../profile';

describe('profileFromAuthUser (S-01 fallback)', () => {
  it('prefers the name from sign-up metadata', () => {
    const p = profileFromAuthUser({ id: 'abcdef12-0000', email: 'ram.k@x.com', created_at: '2026-01-02T00:00:00Z', user_metadata: { full_name: ' Ram Karki ' } });
    expect(p).toMatchObject({ id: 'abcdef12-0000', display_name: 'Ram Karki', username: 'ramk', is_verified: false, created_at: '2026-01-02T00:00:00Z' });
  });
  it('falls back to the e-mail prefix, then to "Customer"', () => {
    expect(profileFromAuthUser({ id: 'u1', email: 'sita@x.com' }).display_name).toBe('sita');
    expect(profileFromAuthUser({ id: 'u1' }).display_name).toBe('Customer');
  });
  it('always yields a username, even for an e-mail made only of symbols', () => {
    expect(profileFromAuthUser({ id: 'abcdef1234', email: '___@x.com' }).username).toBe('userabcdef12');
  });
});

describe('mapOrders / pastOrderAddresses', () => {
  const rows = [
    { id: '1', order_number: 'KB-1', status: 'delivered', total_cents: 150000, created_at: '2026-11-01T00:00:00Z', payment_method: 'cod', shipping_name: 'Sita', shipping_phone: '98', shipping_address_line1: 'Thamel 4', shipping_city: 'Kathmandu', shipping_state: 'Bagmati' },
    { id: '2', order_number: 'KB-2', status: 'pending', total_cents: 5000, created_at: '2026-11-02T00:00:00Z', shipping_address_line1: '  thamel  4', shipping_city: 'kathmandu', shipping_state: 'Bagmati', shipping_name: 'Sita', shipping_phone: '98' },
    { id: '3', order_number: 'KB-3', status: 'pending', total_cents: 1, shipping_address_line1: 'Pokhara Lakeside', shipping_city: 'Pokhara', shipping_state: 'Gandaki', shipping_name: 'S', shipping_phone: '1' },
    { id: 4 }, // malformed: skipped
    null,
  ];
  it('maps valid rows and silently drops malformed ones', () => {
    const o = mapOrders(rows);
    expect(o.map((x) => x.orderNumber)).toEqual(['KB-1', 'KB-2', 'KB-3']);
    expect(o[0]).toMatchObject({ totalCents: 150000, paymentMethod: 'cod' });
  });
  it('is [] for a non-array (the page checks the query error separately and says "could not load")', () => {
    expect(mapOrders(null)).toEqual([]);
    expect(mapOrders({})).toEqual([]);
  });
  it('de-duplicates addresses ignoring case and spacing', () => {
    const a = pastOrderAddresses(mapOrders(rows));
    expect(a).toHaveLength(2);
    expect(a.map((x) => x.city.toLowerCase())).toEqual(['kathmandu', 'pokhara']);
  });
});

describe('mapLoyaltyStatus', () => {
  it('computes stamps to go and vouchers', () => {
    const l = mapLoyaltyStatus({ is_active: true, program_name: 'KB Stylish Rewards', stamps_required: 5, current_stamps: 3, lifetime_stamps: 8, available_rewards: [{ id: 'r' }] })!;
    expect(l).toMatchObject({ currentStamps: 3, stampsRequired: 5, toGo: 2, vouchersAvailable: 1, isActive: true });
  });
  it('never reports a negative "to go" and survives garbage', () => {
    expect(mapLoyaltyStatus({ stamps_required: 5, current_stamps: 9 })!.toGo).toBe(0);
    expect(mapLoyaltyStatus(null)).toBeNull();
    expect(mapLoyaltyStatus('x')).toBeNull();
  });
});
