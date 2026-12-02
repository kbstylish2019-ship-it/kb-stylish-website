'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/custom-ui';
import { Loader2, Calendar as CalendarIcon, X } from 'lucide-react';
import { format, addDays } from 'date-fns';
import toast from 'react-hot-toast';
import { logError } from '@/lib/logging';

/**
 * Request a day off.
 *
 * Build C (2 Dec 2026): stylists are salaried, so the old "10 changes a month + 3 emergency" quota is gone — no
 * budget box, no emergency checkbox, no confirm step. Light theme to match the rest of the stylist area (the old
 * dark classes rendered as washed-out grey on the light dashboard).
 */
interface TimeOffRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  userId: string;
}

export default function TimeOffRequestModal({ isOpen, onClose, onSuccess }: TimeOffRequestModalProps) {
  const [targetDate, setTargetDate] = useState('');
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bookedDates, setBookedDates] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setTargetDate('');
    setReason('');
    setError(null);
    (async () => {
      try {
        const response = await fetch('/api/stylist/override/list');
        if (response.ok) {
          const data = await response.json();
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          setBookedDates(
            (data.overrides || [])
              .filter((o: { start_date: string }) => new Date(o.start_date) >= today)
              .map((o: { start_date: string }) => o.start_date)
          );
        }
      } catch (err) {
        logError('TimeOffModal', 'Failed to load booked dates', { error: err });
      }
    })();
  }, [isOpen]);

  const minDate = format(addDays(new Date(), 1), 'yyyy-MM-dd');
  const dateIsBooked = bookedDates.includes(targetDate);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!targetDate) return setError('Please choose a date.');
    if (dateIsBooked) return setError('You already asked for this day off.');
    if (reason.length > 200) return setError('Please keep the reason under 200 letters.');

    setIsSubmitting(true);
    setError(null);
    try {
      const response = await fetch('/api/stylist/override/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetDate, reason: reason.trim() || undefined, isClosed: true }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Request failed');
      }
      toast.success(data.cached ? 'You already asked for this day' : 'Day off saved');
      onSuccess();
    } catch (err) {
      logError('TimeOffModal', 'Submit failed', { error: err instanceof Error ? err.message : String(err), targetDate });
      const message = "We couldn't save your day off. Please try again, or tell your salon manager.";
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleCancel() {
    if (!isSubmitting) onClose();
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="timeoff-title">
      <div className="fixed inset-0 bg-black/50" onClick={handleCancel} />
      <div className="relative z-50 w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id="timeoff-title" className="flex items-center gap-2 text-lg font-semibold text-gray-900">
            <CalendarIcon className="h-5 w-5 text-gray-600" />
            Ask for a day off
          </h2>
          <button type="button" onClick={handleCancel} aria-label="Close" className="-mr-2 -mt-2 flex h-11 w-11 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm text-gray-600">
            Choose the day you will not be at work. Customers will not be able to book you on that day.
          </p>

          <div>
            <label htmlFor="timeoff-date" className="mb-1 block text-sm font-medium text-gray-800">Date</label>
            <input
              type="date"
              id="timeoff-date"
              min={minDate}
              value={targetDate}
              onChange={(e) => { setTargetDate(e.target.value); setError(null); }}
              className={`min-h-11 w-full rounded-lg border bg-white px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-200 ${dateIsBooked ? 'border-red-400' : 'border-gray-300'}`}
              required
            />
            {dateIsBooked && <p className="mt-1 text-xs text-red-600">You already asked for this day off.</p>}
            {bookedDates.length > 0 && (
              <p className="mt-1 text-xs text-gray-500">
                Already off: {bookedDates.slice(0, 3).map((d) => format(new Date(d), 'MMM d')).join(', ')}
                {bookedDates.length > 3 && ` and ${bookedDates.length - 3} more`}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="timeoff-reason" className="mb-1 block text-sm font-medium text-gray-800">Reason (you can leave this empty)</label>
            <textarea
              id="timeoff-reason"
              value={reason}
              onChange={(e) => { setReason(e.target.value); setError(null); }}
              maxLength={200}
              rows={3}
              placeholder="For example: family event"
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-200"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3" role="alert">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <Button type="button" variant="outline" onClick={handleCancel} disabled={isSubmitting} className="min-h-11 flex-1">
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || dateIsBooked} className="min-h-11 flex-1">
              {isSubmitting ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving…</>) : 'Save day off'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
