'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Button,
  Label
} from '@/components/ui/custom-ui';
import { Loader2, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';
import { logError } from '@/lib/logging';

export interface ExistingScheduleRow {
  id?: string;
  day_of_week: number;
  start_time_local?: string | null;
  end_time_local?: string | null;
  effective_from?: string | null;
  effective_until?: string | null;
}

interface StylistSchedule {
  stylist_user_id: string;
  display_name: string;
  schedules?: ExistingScheduleRow[];
}

interface DaySchedule {
  day_of_week: number;
  start_time: string;
  end_time: string;
  isOff: boolean;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  stylist: StylistSchedule;
  onSuccess: () => void;
  mode?: 'create' | 'edit';
}

const DAYS = [
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
  { value: 0, label: 'Sunday' }
];

const DEFAULT_SCHEDULE: Record<number, DaySchedule> = {
  1: { day_of_week: 1, start_time: '09:00', end_time: '17:00', isOff: false },
  2: { day_of_week: 2, start_time: '09:00', end_time: '17:00', isOff: false },
  3: { day_of_week: 3, start_time: '09:00', end_time: '17:00', isOff: false },
  4: { day_of_week: 4, start_time: '09:00', end_time: '17:00', isOff: false },
  5: { day_of_week: 5, start_time: '09:00', end_time: '17:00', isOff: false },
  6: { day_of_week: 6, start_time: '10:00', end_time: '16:00', isOff: true },
  0: { day_of_week: 0, start_time: '10:00', end_time: '16:00', isOff: true }
};

/** Postgres TIME arrives as "09:00:00"; <input type="time"> wants "09:00". */
function toTimeInput(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  const match = /^(\d{2}):(\d{2})/.exec(value);
  return match ? `${match[1]}:${match[2]}` : fallback;
}

/** Postgres DATE may arrive as a full timestamp; <input type="date"> wants "YYYY-MM-DD". */
function toDateInput(value: string | null | undefined): string {
  if (!value) return '';
  return value.slice(0, 10);
}

/**
 * Builds the editable week from whatever the stylist already has. Days with no
 * existing row are shown as "off" but keep sensible default times, so ticking a
 * day on does not leave empty time inputs.
 */
function buildInitialSchedule(existing?: ExistingScheduleRow[]): Record<number, DaySchedule> {
  if (!existing || existing.length === 0) {
    return DEFAULT_SCHEDULE;
  }

  const byDay = new Map(existing.map(row => [row.day_of_week, row]));

  return DAYS.reduce((acc, day) => {
    const row = byDay.get(day.value);
    const fallback = DEFAULT_SCHEDULE[day.value];
    acc[day.value] = row
      ? {
          day_of_week: day.value,
          start_time: toTimeInput(row.start_time_local, fallback.start_time),
          end_time: toTimeInput(row.end_time_local, fallback.end_time),
          isOff: false
        }
      : { ...fallback, isOff: true };
    return acc;
  }, {} as Record<number, DaySchedule>);
}

export default function ScheduleModal({
  isOpen,
  onClose,
  stylist,
  onSuccess,
  mode = 'create'
}: Props) {
  const isEdit = mode === 'edit';

  const [schedule, setSchedule] = useState<Record<number, DaySchedule>>(DEFAULT_SCHEDULE);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [effectiveFrom, setEffectiveFrom] = useState<string>('');
  const [effectiveUntil, setEffectiveUntil] = useState<string>('');

  // Reload form state whenever the modal opens or the target stylist changes, so
  // reopening on a different row never shows the previous stylist's hours.
  useEffect(() => {
    if (!isOpen) return;

    setSchedule(buildInitialSchedule(isEdit ? stylist.schedules : undefined));
    setError(null);

    const firstRow = stylist.schedules?.[0];
    setEffectiveFrom(isEdit ? toDateInput(firstRow?.effective_from) : '');
    setEffectiveUntil(isEdit ? toDateInput(firstRow?.effective_until) : '');
  }, [isOpen, isEdit, stylist.stylist_user_id, stylist.schedules]);

  function updateDay(dayOfWeek: number, field: keyof DaySchedule, value: any) {
    setSchedule(prev => ({
      ...prev,
      [dayOfWeek]: {
        ...prev[dayOfWeek],
        [field]: value
      }
    }));
    setError(null);
  }

  /** Copies the first working day's hours (Monday first) onto every other working day. Days off stay off. */
  function copyFirstWorkingDayToAll() {
    const first = DAYS.map(d => schedule[d.value]).find(d => !d.isOff);
    if (!first) return;
    setSchedule(prev => {
      const next = { ...prev };
      for (const d of DAYS) {
        if (!next[d.value].isOff) next[d.value] = { ...next[d.value], start_time: first.start_time, end_time: first.end_time };
      }
      return next;
    });
    setError(null);
  }

  function validateSchedule(): string | null {
    const workingDays = Object.values(schedule).filter(day => !day.isOff);

    if (workingDays.length === 0) {
      return 'Turn on at least one working day.';
    }

    for (const day of workingDays) {
      if (!day.start_time || !day.end_time) {
        return `Please set both times for ${DAYS.find(d => d.value === day.day_of_week)?.label}.`;
      }
      if (day.start_time >= day.end_time) {
        return `${DAYS.find(d => d.value === day.day_of_week)?.label}: the closing time must be after the opening time.`;
      }
    }

    // The DB enforces effective_until > effective_from strictly; equal dates would
    // otherwise fail deep in the insert with an unreadable constraint error.
    if (effectiveFrom && effectiveUntil) {
      if (new Date(effectiveFrom) >= new Date(effectiveUntil)) {
        return 'End date must be later than the start date';
      }
    }

    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const validationError = validateSchedule();
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const workingDays = Object.values(schedule)
        .filter(day => !day.isOff)
        .map(({ isOff, ...rest }) => rest);

      const endpoint = isEdit
        ? '/api/admin/schedules/update'
        : '/api/admin/schedules/create';

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stylistId: stylist.stylist_user_id,
          schedules: workingDays,
          effectiveFrom: effectiveFrom || undefined,
          effectiveUntil: effectiveUntil || undefined
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || `Failed to ${isEdit ? 'update' : 'create'} schedule`);
      }

      onSuccess();
    } catch (err) {
      const message = err instanceof Error
        ? err.message
        : `Failed to ${isEdit ? 'update' : 'create'} schedule`;
      setError(message);
      toast.error(message);
      logError('ScheduleModal', 'Submit failed', { mode, error: message });
    } finally {
      setIsSubmitting(false);
    }
  }

  const workingDayCount = Object.values(schedule).filter(d => !d.isOff).length;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] bg-[var(--kb-surface-dark)] border-foreground/10 flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <Calendar className="w-5 h-5" />
            {isEdit ? 'Edit Schedule for' : 'Create Schedule for'} {stylist.display_name}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto space-y-4 pr-2">
            {/* Colours are written light-first with explicit dark: pairs. globals.css
                patches dark utility classes to light values, but only for exact class
                names under main/aside -- an opacity modifier like text-amber-200/80
                compiles to a different class and silently escapes every override,
                rendering pale-on-white. Do not reintroduce /NN opacity on text here. */}
            {isEdit ? (
              <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 p-3 rounded-lg text-sm">
                <p className="font-semibold text-amber-900 dark:text-amber-200">Editing the current schedule</p>
                <p className="text-amber-800 dark:text-amber-100 text-xs">
                  Saving replaces this stylist&apos;s whole week. Unticking a day removes it;
                  ticking one adds it.
                </p>
                <p className="text-amber-700 dark:text-amber-200 text-xs mt-1">
                  Currently {workingDayCount} working {workingDayCount === 1 ? 'day' : 'days'}
                </p>
              </div>
            ) : (
              <div className="bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 p-3 rounded-lg text-sm">
                <p className="font-semibold text-blue-900 dark:text-blue-200">Default Schedule Applied</p>
                <p className="text-blue-800 dark:text-blue-100 text-xs">Mon-Fri: 9am-5pm | Sat-Sun: Off</p>
                <p className="text-blue-700 dark:text-blue-200 text-xs mt-1">Customize below as needed</p>
              </div>
            )}

            {/* Item 10 (2 Dec 2026): one row per day. A big Working/Off switch (44px) replaces the 16px "Day Off"
                checkbox, times stack under the day name on a phone, and one button copies a day's hours to the rest. */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-medium text-foreground">Weekly hours</h3>
                <button
                  type="button"
                  onClick={copyFirstWorkingDayToAll}
                  className="min-h-11 rounded-lg px-3 text-xs font-medium text-foreground ring-1 ring-foreground/15 hover:bg-foreground/5"
                >
                  Copy the first working day&apos;s hours to every working day
                </button>
              </div>
              <ul className="divide-y divide-foreground/10 rounded-xl border border-foreground/10">
                {DAYS.map(day => {
                  const d = schedule[day.value];
                  return (
                    <li key={day.value} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:gap-4">
                      <div className="flex items-center justify-between sm:w-44">
                        <span className="text-sm font-medium text-foreground">{day.label}</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={!d.isOff}
                          aria-label={`${day.label}: ${d.isOff ? 'day off' : 'working'}`}
                          onClick={() => updateDay(day.value, 'isOff', !d.isOff)}
                          className={`min-h-11 min-w-24 rounded-full px-4 text-sm font-medium ${d.isOff ? 'bg-foreground/10 text-foreground/70' : 'bg-emerald-600 text-white'}`}
                        >
                          {d.isOff ? 'Day off' : 'Working'}
                        </button>
                      </div>
                      {d.isOff ? (
                        <p className="text-xs text-foreground/60 sm:flex-1">Not working. Tap “Day off” to add hours.</p>
                      ) : (
                        <div className="flex flex-1 items-center gap-2">
                          <input
                            type="time"
                            aria-label={`${day.label} start time`}
                            value={d.start_time}
                            onChange={(e) => updateDay(day.value, 'start_time', e.target.value)}
                            className="min-h-11 w-full min-w-0 rounded-lg border border-foreground/10 bg-foreground/5 px-2 text-sm text-foreground focus:border-[var(--kb-accent-gold)]/50 focus:outline-none focus:ring-2 focus:ring-[var(--kb-accent-gold)]/20"
                          />
                          <span className="text-xs text-foreground/60">to</span>
                          <input
                            type="time"
                            aria-label={`${day.label} end time`}
                            value={d.end_time}
                            onChange={(e) => updateDay(day.value, 'end_time', e.target.value)}
                            className="min-h-11 w-full min-w-0 rounded-lg border border-foreground/10 bg-foreground/5 px-2 text-sm text-foreground focus:border-[var(--kb-accent-gold)]/50 focus:outline-none focus:ring-2 focus:ring-[var(--kb-accent-gold)]/20"
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>

          {/* Effective Dates Section */}
          <div className="border-t border-foreground/10 pt-4 mt-4">
            <div className="bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 rounded-lg p-3 mb-4">
              <div className="flex items-center gap-2 mb-2">
                <Calendar className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                <span className="font-semibold text-blue-900 dark:text-blue-200">Optional: Set Effective Dates</span>
              </div>
              <p className="text-xs text-blue-800 dark:text-blue-100">
                Use this for seasonal workers, temporary schedules, or time-limited arrangements.
                Leave empty for permanent schedules.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="effective-from" className="text-sm text-foreground/80">Start Date (Optional)</Label>
                <input
                  type="date"
                  id="effective-from"
                  value={effectiveFrom}
                  onChange={(e) => setEffectiveFrom(e.target.value)}
                  className="w-full rounded-lg border border-foreground/10 bg-foreground/5 px-3 py-2 text-sm text-foreground focus:border-[var(--kb-accent-gold)]/50 focus:outline-none focus:ring-2 focus:ring-[var(--kb-accent-gold)]/20"
                />
                <p className="text-xs text-foreground/60 mt-1">
                  Schedule starts on this date (default: today)
                </p>
              </div>

              <div>
                <Label htmlFor="effective-until" className="text-sm text-foreground/80">End Date (Optional)</Label>
                <input
                  type="date"
                  id="effective-until"
                  value={effectiveUntil}
                  onChange={(e) => setEffectiveUntil(e.target.value)}
                  min={effectiveFrom || undefined}
                  className="w-full rounded-lg border border-foreground/10 bg-foreground/5 px-3 py-2 text-sm text-foreground focus:border-[var(--kb-accent-gold)]/50 focus:outline-none focus:ring-2 focus:ring-[var(--kb-accent-gold)]/20"
                />
                <p className="text-xs text-foreground/60 mt-1">
                  Schedule ends on this date (leave empty for permanent)
                </p>
              </div>
            </div>

            {/* Examples Accordion */}
            <details className="mt-3">
              <summary className="text-xs text-foreground/60 cursor-pointer hover:text-foreground/80 select-none">
                📚 When to use effective dates? (Click to expand)
              </summary>
              <div className="mt-2 space-y-1 text-xs text-foreground/70 pl-4 border-l-2 border-blue-300 dark:border-blue-500/30 ml-1">
                <div>✅ <strong>Summer intern:</strong> Jun 1 - Aug 31</div>
                <div>✅ <strong>Holiday staff:</strong> Nov 15 - Jan 15</div>
                <div>✅ <strong>Maternity cover:</strong> Mar 1 - May 31</div>
                <div>✅ <strong>Temporary schedule:</strong> Specific week or month</div>
                <div>💡 <strong>Permanent staff:</strong> Leave end date empty</div>
              </div>
            </details>
          </div>
          </div>

          {error && (
            <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-lg p-3 flex-shrink-0">
              <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 pt-2 border-t border-foreground/10 flex-shrink-0 sm:flex-row sm:justify-end [&>button]:min-h-11">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  {isEdit ? 'Saving...' : 'Creating...'}
                </>
              ) : (
                isEdit ? 'Save Changes' : 'Create Schedule'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
