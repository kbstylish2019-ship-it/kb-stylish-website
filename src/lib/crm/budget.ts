/**
 * Stylist override-budget display (QA S-08, 2 Dec 2026).
 *
 * The dashboard showed "Resets: Jul 1, 2026" in November: the monthly reset only ran inside the override-REQUEST
 * rpc, so a stylist who had not requested one kept the July row forever. The database now also rolls the row
 * (roll_my_override_budget_v1, called by the routes), but the display must be right even when that function is not
 * deployed yet or fails — so a reset date in the past is rolled forward here, the same way the database does it:
 * counter back to 0, next reset = the 1st of next month 00:00 UTC (date_trunc('month', now() + '1 month')).
 */

export interface BudgetRow {
  monthly_override_limit: number;
  current_month_overrides: number;
  emergency_overrides_remaining: number;
  budget_reset_at: string | null;
}

export interface EffectiveBudget {
  monthlyLimit: number;
  monthlyUsed: number;
  monthlyRemaining: number;
  emergencyRemaining: number;
  resetsAt: string;
  /** true when the stored period had already ended and the numbers shown are the fresh month's */
  rolledForward: boolean;
}

export function nextMonthStartUtc(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0, 0));
}

export function effectiveBudget(row: BudgetRow, now: Date = new Date()): EffectiveBudget {
  const resetMs = row.budget_reset_at ? Date.parse(row.budget_reset_at) : NaN;
  // A missing/garbled date counts as overdue: showing "no reset date" would be just as confusing as a stale one.
  const overdue = Number.isNaN(resetMs) || resetMs <= now.getTime();
  const used = overdue ? 0 : row.current_month_overrides;
  return {
    monthlyLimit: row.monthly_override_limit,
    monthlyUsed: used,
    monthlyRemaining: Math.max(0, row.monthly_override_limit - used),
    emergencyRemaining: row.emergency_overrides_remaining,
    resetsAt: overdue ? nextMonthStartUtc(now).toISOString() : (row.budget_reset_at as string),
    rolledForward: overdue,
  };
}
