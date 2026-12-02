'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, Clock, Users, AlertCircle, Check, Loader2, Plus, Trash2, Shield, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import { confirmAction } from '@/components/admin/confirmAsync';

// Item 10 (2 Dec 2026): "add a closure / leave in a few taps".
// Old form asked for an "override type" (4 jargon options), a 0-100 "priority" slider and showed a wide card grid.
// Now: Who -> When (quick buttons) -> All day or shorter hours -> Save. The type is derived from those answers and the
// server picks the priority (see api/admin/schedule-overrides/create), so staff never see either word.
// NO leave-quota UI here on purpose: Build C removes stylist leave quotas.

type OverrideType = 'business_closure' | 'stylist_vacation' | 'seasonal_hours' | 'special_event';

interface ScheduleOverride {
  id: string;
  override_type: string;
  applies_to_all_stylists: boolean;
  stylist_user_id: string | null;
  start_date: string;
  end_date: string;
  override_start_time: string | null;
  override_end_time: string | null;
  is_closed: boolean;
  priority: number;
  reason: string | null;
  created_at: string;
  created_by?: string | null;
  stylist_display_name?: string | null;
}

interface Stylist {
  user_id: string;
  display_name: string;
  title: string | null;
}

interface Props {
  initialOverrides: ScheduleOverride[];
  stylists: Stylist[];
  currentAdminId?: string;
}

const KTM_TZ = 'Asia/Kathmandu';

/** Today as YYYY-MM-DD in Nepal time (the browser could be anywhere; the salon is in Kathmandu). */
function ktmToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: KTM_TZ }).format(new Date());
}

/** Adds days to a YYYY-MM-DD string without any timezone drift. */
function addDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** Formats a YYYY-MM-DD (or ISO) date for display, e.g. "5 Dec 2026". Never shows "Invalid Date". */
function formatDay(value: string | null | undefined): string {
  if (!value) return '—';
  const dt = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: /^\d{4}-\d{2}-\d{2}$/.test(value) ? 'UTC' : KTM_TZ });
}

function hhmm(t: string | null | undefined): string {
  return t ? t.slice(0, 5) : '';
}

/** Plain-words label for a saved row. */
function describe(o: ScheduleOverride): { title: string; tone: 'closed' | 'hours' } {
  if (o.is_closed) {
    return { title: o.applies_to_all_stylists ? 'Salon closed' : 'Leave', tone: 'closed' };
  }
  return { title: o.applies_to_all_stylists ? 'Different hours for everyone' : 'Different hours', tone: 'hours' };
}

const inputCls =
  'min-h-11 w-full rounded-lg border border-foreground/15 bg-foreground/5 px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[var(--kb-primary-brand)] disabled:opacity-50';

export default function ScheduleOverridesClient({ initialOverrides, stylists, currentAdminId }: Props) {
  const router = useRouter();
  const [overrides, setOverrides] = useState<ScheduleOverride[]>(initialOverrides);
  const [isCreating, setIsCreating] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form state
  const [appliesToAll, setAppliesToAll] = useState(false);
  const [selectedStylistId, setSelectedStylistId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isClosed, setIsClosed] = useState(true);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  const [reason, setReason] = useState('');

  // After router.refresh() the server sends fresh rows; take them.
  useEffect(() => {
    setOverrides(initialOverrides);
  }, [initialOverrides]);

  const today = ktmToday();

  function pickRange(from: string, to: string) {
    setStartDate(from);
    setEndDate(to);
    setError(null);
  }

  function resetForm() {
    setAppliesToAll(false);
    setSelectedStylistId('');
    setStartDate('');
    setEndDate('');
    setIsClosed(true);
    setStartTime('09:00');
    setEndTime('17:00');
    setReason('');
  }

  function validateForm(): string | null {
    if (!appliesToAll && !selectedStylistId) return 'Choose who this is for.';
    if (!startDate) return 'Choose the first day.';
    if (!endDate) return 'Choose the last day.';
    if (endDate < startDate) return 'The last day cannot be before the first day.';
    if (!isClosed) {
      if (!startTime || !endTime) return 'Set the opening and closing time.';
      if (startTime >= endTime) return 'The closing time must be after the opening time.';
    }
    return null;
  }

  async function handleDeleteOverride(overrideId: string) {
    if (!(await confirmAction({ title: 'Remove this?', description: 'Customers will be able to book those days again.', tone: 'danger', confirmLabel: 'Remove' }))) {
      return;
    }
    setDeletingId(overrideId);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(`/api/admin/schedule-overrides/${overrideId}`, { method: 'DELETE' });
      const data = await response.json();
      if (!data.success) throw new Error(data.error || 'Could not remove it');
      setSuccess('Removed.');
      setOverrides(prev => prev.filter(o => o.id !== overrideId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove it');
    } finally {
      setDeletingId(null);
    }
  }

  async function handleCreateOverride() {
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }
    setIsLoading(true);
    setError(null);
    setSuccess(null);

    // Derived from the answers; the server sets the priority for each type.
    const overrideType: OverrideType = appliesToAll
      ? isClosed ? 'business_closure' : 'seasonal_hours'
      : isClosed ? 'stylist_vacation' : 'special_event';

    try {
      const response = await fetch('/api/admin/schedule-overrides/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          overrideType,
          appliesToAllStylists: appliesToAll,
          stylistUserId: appliesToAll ? undefined : selectedStylistId,
          startDate,
          endDate,
          isClosed,
          overrideStartTime: isClosed ? undefined : startTime,
          overrideEndTime: isClosed ? undefined : endTime,
          reason: reason.trim() || undefined,
        }),
      });
      const data = await response.json();
      if (!data.success) throw new Error(data.error || 'Could not save');

      setSuccess('Saved. Customers cannot book those days now.');
      setIsCreating(false);
      resetForm();
      router.refresh(); // server re-reads the list; the effect above applies it
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save');
    } finally {
      setIsLoading(false);
    }
  }

  const chip = (active: boolean) =>
    cn(
      'min-h-11 rounded-full px-4 text-sm font-medium ring-1 transition-colors',
      active ? 'bg-[var(--kb-primary-brand)] text-white ring-transparent' : 'bg-foreground/5 text-foreground ring-foreground/15 hover:bg-foreground/10'
    );

  const rangeIs = (from: string, to: string) => startDate === from && endDate === to;

  return (
    <div className="space-y-6">
      {success && (
        <div role="status" className="flex items-start gap-3 rounded-lg border border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/10">
          <Check className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-600 dark:text-emerald-400" />
          <p className="text-sm text-emerald-800 dark:text-emerald-200">{success}</p>
        </div>
      )}
      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-lg border border-red-300 bg-red-50 p-4 dark:border-red-500/20 dark:bg-red-500/10">
          <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-600 dark:text-red-400" />
          <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
        </div>
      )}

      {!isCreating ? (
        <button
          type="button"
          onClick={() => { setIsCreating(true); setSuccess(null); }}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-foreground/20 bg-foreground/5 p-4 hover:bg-foreground/10"
        >
          <Plus className="h-5 w-5" />
          <span className="font-medium">Add leave or a closure</span>
        </button>
      ) : (
        <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-4 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold sm:text-xl">Add leave or a closure</h2>
            <button
              type="button"
              onClick={() => { setIsCreating(false); setError(null); }}
              disabled={isLoading}
              className="min-h-11 px-3 text-sm text-foreground/70 hover:text-foreground disabled:opacity-50"
            >
              Cancel
            </button>
          </div>

          <div className="space-y-6">
            {/* 1. Who */}
            <fieldset>
              <legend className="mb-2 text-sm font-medium">1. Who is this for?</legend>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={chip(!appliesToAll)} onClick={() => setAppliesToAll(false)} disabled={isLoading}>
                  One stylist
                </button>
                <button type="button" className={chip(appliesToAll)} onClick={() => { setAppliesToAll(true); setSelectedStylistId(''); }} disabled={isLoading}>
                  Everyone (whole salon)
                </button>
              </div>
              {!appliesToAll && (
                <select
                  aria-label="Stylist"
                  value={selectedStylistId}
                  onChange={(e) => setSelectedStylistId(e.target.value)}
                  disabled={isLoading}
                  className={cn(inputCls, 'mt-3 [&>option]:text-black')}
                >
                  <option value="">Choose a stylist…</option>
                  {stylists.map((s) => (
                    <option key={s.user_id} value={s.user_id}>
                      {s.display_name}{s.title ? ` (${s.title})` : ''}
                    </option>
                  ))}
                </select>
              )}
              {!appliesToAll && stylists.length === 0 && (
                <p className="mt-2 text-xs text-foreground/70">No active stylists were found, so you can only add a whole-salon closure.</p>
              )}
            </fieldset>

            {/* 2. When */}
            <fieldset>
              <legend className="mb-2 text-sm font-medium">2. Which days?</legend>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={chip(rangeIs(today, today))} onClick={() => pickRange(today, today)} disabled={isLoading}>Today</button>
                <button type="button" className={chip(rangeIs(addDays(today, 1), addDays(today, 1)))} onClick={() => pickRange(addDays(today, 1), addDays(today, 1))} disabled={isLoading}>Tomorrow</button>
                <button type="button" className={chip(rangeIs(today, addDays(today, 2)))} onClick={() => pickRange(today, addDays(today, 2))} disabled={isLoading}>Next 3 days</button>
                <button type="button" className={chip(rangeIs(today, addDays(today, 6)))} onClick={() => pickRange(today, addDays(today, 6))} disabled={isLoading}>Next 7 days</button>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="mb-1 block text-foreground/80">First day</span>
                  <input
                    type="date"
                    value={startDate}
                    min={today}
                    onChange={(e) => { setStartDate(e.target.value); if (!endDate || endDate < e.target.value) setEndDate(e.target.value); }}
                    disabled={isLoading}
                    className={inputCls}
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block text-foreground/80">Last day</span>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate || today}
                    onChange={(e) => setEndDate(e.target.value)}
                    disabled={isLoading}
                    className={inputCls}
                  />
                </label>
              </div>
              {startDate && endDate && startDate <= endDate && (
                <p className="mt-2 text-xs text-foreground/70">
                  {startDate === endDate ? formatDay(startDate) : `${formatDay(startDate)} to ${formatDay(endDate)}`}
                </p>
              )}
            </fieldset>

            {/* 3. All day or shorter hours */}
            <fieldset>
              <legend className="mb-2 text-sm font-medium">3. Closed all day, or different hours?</legend>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={chip(isClosed)} onClick={() => setIsClosed(true)} disabled={isLoading}>Closed all day</button>
                <button type="button" className={chip(!isClosed)} onClick={() => setIsClosed(false)} disabled={isLoading}>Different hours</button>
              </div>
              {!isClosed && (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <label className="block text-sm">
                    <span className="mb-1 block text-foreground/80">Opens</span>
                    <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} disabled={isLoading} className={inputCls} />
                  </label>
                  <label className="block text-sm">
                    <span className="mb-1 block text-foreground/80">Closes</span>
                    <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} disabled={isLoading} className={inputCls} />
                  </label>
                </div>
              )}
            </fieldset>

            {/* 4. Reason */}
            <label className="block text-sm">
              <span className="mb-1 block font-medium">4. Note (optional)</span>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={isLoading}
                maxLength={200}
                placeholder="e.g. Dashain, sick leave, family function"
                className={inputCls}
              />
            </label>

            <button
              type="button"
              onClick={handleCreateOverride}
              disabled={isLoading}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--kb-primary-brand)] px-6 font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {isLoading ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      )}

      {/* Existing list */}
      <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-4 sm:p-6">
        <h2 className="mb-4 text-lg font-bold sm:text-xl">Leave and closures ({overrides.length})</h2>

        {overrides.length === 0 ? (
          <p className="py-8 text-center text-sm text-foreground/70">Nothing added yet. Every stylist follows their normal weekly hours.</p>
        ) : (
          <ul className="space-y-3">
            {overrides.map((o) => {
              const { title, tone } = describe(o);
              const byStylist = !!o.stylist_user_id && o.created_by === o.stylist_user_id;
              const mine = !!currentAdminId && o.created_by === currentAdminId;
              const past = o.end_date < today;
              return (
                <li key={o.id} className={cn('rounded-lg border border-foreground/10 bg-foreground/5 p-4', past && 'opacity-60')}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-medium">{title}</h3>
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] ring-1',
                            tone === 'closed'
                              ? 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/15 dark:text-red-300 dark:ring-red-500/30'
                              : 'bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/30'
                          )}
                        >
                          {tone === 'closed' ? 'Closed' : 'Different hours'}
                        </span>
                        {past && <span className="text-[11px] text-foreground/70">Finished</span>}
                        {byStylist ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800 ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30">
                            <User className="h-3 w-3" /> Asked by stylist
                          </span>
                        ) : (
                          o.created_by && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-700 ring-1 ring-gray-200 dark:bg-gray-500/15 dark:text-gray-300 dark:ring-gray-500/30">
                              <Shield className="h-3 w-3" /> {mine ? 'Added by you' : 'Added by admin'}
                            </span>
                          )
                        )}
                      </div>

                      <div className="mt-2 space-y-1 text-sm text-foreground/80">
                        <p>
                          <Calendar className="mr-1 inline h-3 w-3" />
                          {o.start_date === o.end_date ? formatDay(o.start_date) : `${formatDay(o.start_date)} to ${formatDay(o.end_date)}`}
                        </p>
                        {!o.is_closed && o.override_start_time && o.override_end_time && (
                          <p>
                            <Clock className="mr-1 inline h-3 w-3" />
                            {hhmm(o.override_start_time)} – {hhmm(o.override_end_time)}
                          </p>
                        )}
                        <p>
                          <Users className="mr-1 inline h-3 w-3" />
                          {o.applies_to_all_stylists ? 'Everyone' : o.stylist_display_name || 'One stylist'}
                        </p>
                        {o.reason && <p className="text-xs italic">“{o.reason}”</p>}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteOverride(o.id)}
                      disabled={deletingId === o.id}
                      aria-label="Remove"
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-red-600 hover:bg-red-500/10 disabled:opacity-50 dark:text-red-400"
                    >
                      {deletingId === o.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
