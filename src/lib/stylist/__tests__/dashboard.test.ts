import { paymentStatusFromIntent, isNewBooking, groupByToday } from '../dashboard';

describe('paymentStatusFromIntent', () => {
  it('treats COD, empty and missing ids as pay at salon', () => {
    expect(paymentStatusFromIntent('pi_cod_abc123')).toBe('pay_at_salon');
    expect(paymentStatusFromIntent('')).toBe('pay_at_salon');
    expect(paymentStatusFromIntent(null)).toBe('pay_at_salon');
    expect(paymentStatusFromIntent(undefined)).toBe('pay_at_salon');
  });
  it('treats eSewa / Khalti / other gateway ids as paid online', () => {
    expect(paymentStatusFromIntent('pi_esewa_1')).toBe('paid_online');
    expect(paymentStatusFromIntent('pi_khalti_1')).toBe('paid_online');
    expect(paymentStatusFromIntent('NPX-123')).toBe('paid_online');
  });
});

describe('isNewBooking', () => {
  const now = new Date('2026-12-03T10:00:00Z');
  it('is true inside 24h, false outside, false for bad input', () => {
    expect(isNewBooking('2026-12-03T02:00:00Z', now)).toBe(true);
    expect(isNewBooking('2026-12-01T10:00:00Z', now)).toBe(false);
    expect(isNewBooking(null, now)).toBe(false);
    expect(isNewBooking('nonsense', now)).toBe(false);
    expect(isNewBooking('2026-12-04T10:00:00Z', now)).toBe(false); // future created_at is not "new"
  });
});

describe('groupByToday', () => {
  const now = new Date(2026, 11, 3, 9, 0, 0); // local time
  const mk = (id: string, d: Date, status = 'confirmed') => ({ id, startTime: d.toISOString(), status });
  it('puts today first, sorts by time, drops cancelled and past days', () => {
    const r = groupByToday(
      [
        mk('later', new Date(2026, 11, 5, 11)),
        mk('today2', new Date(2026, 11, 3, 15)),
        mk('today1', new Date(2026, 11, 3, 10)),
        mk('cancelled', new Date(2026, 11, 3, 12), 'cancelled'),
        mk('yesterday', new Date(2026, 11, 2, 10)),
        mk('tomorrow', new Date(2026, 11, 4, 10)),
      ],
      now
    );
    expect(r.today.map((b) => b.id)).toEqual(['today1', 'today2']);
    expect(r.upcoming.map((b) => b.id)).toEqual(['tomorrow', 'later']);
  });
});
