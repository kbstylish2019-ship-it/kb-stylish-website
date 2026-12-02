import { normalizeOrderNumber, buildTimeline, nextStepText, orderIsLate, isCanceled } from '../trackOrder';

describe('normalizeOrderNumber (item 6)', () => {
  it.each([
    ['ORD-20261203-01234', 'ORD-20261203-01234'],
    ['ord-20261203-01234', 'ORD-20261203-01234'],
    ['  ORD 20261203 01234 ', 'ORD-20261203-01234'],
    ['20261203-01234', 'ORD-20261203-01234'],
    ['2026120301234', 'ORD-20261203-01234'],
    ['#ORD_20261203_01234.', 'ORD-20261203-01234'],
    ['ORD20261203 01234', 'ORD-20261203-01234'],
  ])('%s -> %s', (input, want) => expect(normalizeOrderNumber(input)).toBe(want));

  it('rejects things that cannot be an order number', () => {
    expect(normalizeOrderNumber('')).toBeNull();
    expect(normalizeOrderNumber(null)).toBeNull();
    expect(normalizeOrderNumber('01234')).toBeNull();
    expect(normalizeOrderNumber('ORD-2026-001234')).toBeNull();
    expect(normalizeOrderNumber('pi_cod_abc')).toBeNull();
  });
});

describe('buildTimeline', () => {
  const base = { created_at: '2026-12-03T05:00:00Z' };
  it('new order: placed done, confirmed is current, rest upcoming', () => {
    expect(buildTimeline({ ...base, status: 'pending' }).map((s) => s.state)).toEqual(['done', 'current', 'upcoming', 'upcoming']);
  });
  it('shipped by status even when timestamps are missing', () => {
    expect(buildTimeline({ ...base, status: 'shipped' }).map((s) => s.state)).toEqual(['done', 'done', 'done', 'current']);
  });
  it('delivered: everything done, nothing current', () => {
    expect(buildTimeline({ ...base, status: 'delivered' }).every((s) => s.state === 'done')).toBe(true);
  });
  it('a timestamp counts as done even if status lags', () => {
    const t = buildTimeline({ ...base, status: 'pending', confirmed_at: '2026-12-03T06:00:00Z' });
    expect(t[1].state).toBe('done');
    expect(t[2].state).toBe('current');
  });
});

describe('nextStepText / flags', () => {
  it('COD shipped tells them to keep cash ready', () => {
    expect(nextStepText({ status: 'shipped', created_at: null, payment_method: 'cod' })).toMatch(/cash/i);
  });
  it('cancelled and refunded are different messages', () => {
    expect(nextStepText({ status: 'canceled', created_at: null })).toMatch(/cancelled/);
    expect(nextStepText({ status: 'refunded', created_at: null })).toMatch(/refunded/);
    expect(isCanceled('cancelled')).toBe(true);
    expect(isCanceled('pending')).toBe(false);
  });
  it('late only after 5 days and only while open', () => {
    const now = Date.parse('2026-12-10T00:00:00Z');
    expect(orderIsLate({ status: 'confirmed', created_at: '2026-12-03T00:00:00Z' }, now)).toBe(true);
    expect(orderIsLate({ status: 'confirmed', created_at: '2026-12-08T00:00:00Z' }, now)).toBe(false);
    expect(orderIsLate({ status: 'delivered', created_at: '2026-12-03T00:00:00Z' }, now)).toBe(false);
  });
});
