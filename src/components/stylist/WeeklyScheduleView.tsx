'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Loader2, Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { format, startOfWeek, endOfWeek, addWeeks, addDays, isSameDay } from 'date-fns';
import { logError } from '@/lib/logging';

/**
 * One week of the stylist's working hours, with previous / next week buttons and the days they asked off marked.
 * Build C (2 Dec 2026): light theme (the old bg-white/5 + text-foreground classes read as grey-on-grey on the light
 * dashboard), one card per day instead of a 3-column table so it fits a 390px phone with no sideways scroll.
 */
interface ScheduleDay {
  schedule_date: string; // yyyy-MM-dd
  day_of_week: number;
  start_time_local: string | null;
  end_time_local: string | null;
  break_start: string | null;
  break_end: string | null;
  is_available: boolean;
}

interface TimeOff {
  start_date: string;
  end_date?: string | null;
  reason?: string | null;
}

interface WeeklyScheduleViewProps {
  userId: string;
  refreshKey?: number;
}

function formatTime(time: string | null): string {
  if (!time) return '-';
  const [hours, minutes] = time.split(':');
  const hour = parseInt(hours, 10);
  if (Number.isNaN(hour)) return time;
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
  return `${displayHour}:${minutes} ${ampm}`;
}

export default function WeeklyScheduleView({ refreshKey }: WeeklyScheduleViewProps) {
  const [weekOffset, setWeekOffset] = useState(0);
  const [schedule, setSchedule] = useState<ScheduleDay[]>([]);
  const [timeOff, setTimeOff] = useState<TimeOff[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const weekStart = startOfWeek(addWeeks(new Date(), weekOffset), { weekStartsOn: 1 });
  const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
  const startStr = format(weekStart, 'yyyy-MM-dd');
  const endStr = format(weekEnd, 'yyyy-MM-dd');

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [schedRes, offRes] = await Promise.all([
        fetch(`/api/stylist/schedule?start=${startStr}&end=${endStr}`),
        fetch('/api/stylist/override/list'),
      ]);
      if (!schedRes.ok) throw new Error('schedule');
      const data = await schedRes.json();
      setSchedule(data.schedule || []);
      // Time-off is a nice extra: if it fails to load we still show the hours (and say nothing false about days off).
      if (offRes.ok) {
        const off = await offRes.json();
        setTimeOff(off.overrides || []);
      }
    } catch (err) {
      logError('WeeklyScheduleView', 'Load schedule failed', { error: err instanceof Error ? err.message : String(err) });
      setError("We couldn't load your working hours. Please check your internet and try again.");
    } finally {
      setIsLoading(false);
    }
  }, [startStr, endStr]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const isOff = (d: Date) => {
    const key = format(d, 'yyyy-MM-dd');
    return timeOff.find((o) => o.start_date <= key && key <= (o.end_date || o.start_date));
  };
  const weekLabel =
    weekOffset === 0 ? 'This week' : weekOffset === 1 ? 'Next week' : weekOffset === -1 ? 'Last week' : 'Week of';

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm ring-1 ring-gray-100">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 p-4">
        <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900">
          <CalendarIcon className="h-5 w-5 text-gray-600" />
          My week
        </h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w - 1)}
            aria-label="Previous week"
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset(0)}
            className="min-h-11 rounded-lg px-3 text-sm font-medium text-gray-800 hover:bg-gray-100"
            aria-label="Go to this week"
          >
            {weekLabel === 'Week of' ? 'Week of ' : `${weekLabel}: `}
            {format(weekStart, 'MMM d')} – {format(weekEnd, 'MMM d')}
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w + 1)}
            aria-label="Next week"
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center p-10" role="status">
          <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
          <span className="ml-3 text-gray-600">Loading your week…</span>
        </div>
      ) : error ? (
        <div className="p-4">
          <div className="rounded-lg border border-red-200 bg-red-50 p-4" role="alert">
            <p className="text-red-700">{error}</p>
            <button onClick={load} className="mt-2 min-h-11 text-sm font-medium text-red-700 underline">
              Try again
            </button>
          </div>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-gray-100">
            {days.map((d) => {
              const key = format(d, 'yyyy-MM-dd');
              const row = schedule.find((s) => s.schedule_date === key);
              const off = isOff(d);
              const working = !!row?.start_time_local && !off;
              const today = isSameDay(d, new Date());
              return (
                <li key={key} className={`flex items-start justify-between gap-3 px-4 py-3 ${today ? 'bg-blue-50' : ''}`}>
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900">
                      {format(d, 'EEEE')}
                      {today && <span className="ml-2 rounded-full bg-blue-600 px-2 py-0.5 text-xs font-medium text-white">Today</span>}
                    </p>
                    <p className="text-xs text-gray-500">{format(d, 'MMM d')}</p>
                  </div>
                  <div className="text-right text-sm">
                    {off ? (
                      <>
                        <p className="font-medium text-amber-700">Day off</p>
                        {off.reason && <p className="max-w-[12rem] truncate text-xs text-gray-500">{off.reason}</p>}
                      </>
                    ) : working ? (
                      <>
                        <p className="font-medium text-gray-900">
                          {formatTime(row!.start_time_local)} – {formatTime(row!.end_time_local)}
                        </p>
                        {row!.break_start && (
                          <p className="text-xs text-gray-500">
                            Break {formatTime(row!.break_start)} – {formatTime(row!.break_end)}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="italic text-gray-500">Not working</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {schedule.length === 0 && (
            <div className="border-t border-gray-100 p-6 text-center">
              <p className="text-gray-700">Your working hours are not set up yet</p>
              <p className="mt-1 text-sm text-gray-500">Please ask your salon manager to add them.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
