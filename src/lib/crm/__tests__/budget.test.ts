import { effectiveBudget, nextMonthStartUtc } from '../budget';

const row = { monthly_override_limit: 10, current_month_overrides: 4, emergency_overrides_remaining: 3 };

describe('effectiveBudget (S-08)', () => {
  it('the exact QA case: reset date Jul 1 2026 shown on 30 Nov 2026 rolls forward to 1 Dec and shows a fresh month', () => {
    const b = effectiveBudget({ ...row, budget_reset_at: '2026-07-01T00:00:00Z' }, new Date('2026-11-30T09:00:00Z'));
    expect(b.resetsAt).toBe('2026-12-01T00:00:00.000Z');
    expect(b.monthlyUsed).toBe(0);
    expect(b.monthlyRemaining).toBe(10);
    expect(b.rolledForward).toBe(true);
    expect(b.emergencyRemaining).toBe(3); // emergency allowance is not part of the monthly reset
  });
  it('leaves a current period alone', () => {
    const b = effectiveBudget({ ...row, budget_reset_at: '2026-12-01T00:00:00Z' }, new Date('2026-11-30T09:00:00Z'));
    expect(b).toMatchObject({ monthlyUsed: 4, monthlyRemaining: 6, resetsAt: '2026-12-01T00:00:00Z', rolledForward: false });
  });
  it('treats a reset exactly now as due, and a missing date as due', () => {
    const now = new Date('2026-12-01T00:00:00Z');
    expect(effectiveBudget({ ...row, budget_reset_at: '2026-12-01T00:00:00Z' }, now).rolledForward).toBe(true);
    expect(effectiveBudget({ ...row, budget_reset_at: null }, now).resetsAt).toBe('2027-01-01T00:00:00.000Z');
  });
  it('rolls over the year end', () => {
    expect(nextMonthStartUtc(new Date('2026-12-15T00:00:00Z')).toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });
  it('never reports a negative remaining', () => {
    const b = effectiveBudget({ ...row, current_month_overrides: 14, budget_reset_at: '2026-12-01T00:00:00Z' }, new Date('2026-11-30T00:00:00Z'));
    expect(b.monthlyRemaining).toBe(0);
  });
});
