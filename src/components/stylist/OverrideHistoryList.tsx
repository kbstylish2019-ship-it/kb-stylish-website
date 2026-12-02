'use client';

import React, { useState, useEffect } from 'react';
import { Loader2, Clock, CheckCircle } from 'lucide-react';
import { format } from 'date-fns';
import { logError } from '@/lib/logging';

/**
 * Days off the stylist asked for. Build C (2 Dec 2026): light theme, plain words, no quota wording.
 */
interface Override {
  id: string;
  override_type: string;
  start_date: string;
  end_date: string;
  reason: string | null;
  is_closed: boolean;
  created_at: string;
}

interface OverrideHistoryListProps {
  userId: string;
  refreshKey?: number;
}

export default function OverrideHistoryList({ refreshKey }: OverrideHistoryListProps) {
  const [overrides, setOverrides] = useState<Override[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadOverrides();
  }, [refreshKey]);

  async function loadOverrides() {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/stylist/override/list');
      if (!response.ok) throw new Error('Failed to fetch overrides');
      const data = await response.json();
      setOverrides(data.overrides || []);
    } catch (err) {
      logError('OverrideHistoryList', 'Load overrides failed', { error: err instanceof Error ? err.message : String(err) });
      setError("We couldn't load your days off. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = overrides.filter((o) => new Date(o.start_date) >= today);
  const past = overrides.filter((o) => new Date(o.start_date) < today);

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm ring-1 ring-gray-100" role="status">
        <div className="flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
          <span className="ml-3 text-gray-600">Loading your days off…</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm ring-1 ring-gray-100">
        <div className="rounded-lg border border-red-200 bg-red-50 p-4" role="alert">
          <p className="text-sm text-red-700">{error}</p>
          <button onClick={loadOverrides} className="mt-2 min-h-11 text-sm font-medium text-red-700 underline">
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm ring-1 ring-gray-100">
      <div className="border-b border-gray-200 p-4">
        <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900">
          <Clock className="h-5 w-5 text-gray-600" />
          My days off
        </h3>
      </div>

      <div className="space-y-4 p-4">
        {overrides.length === 0 ? (
          <div className="py-6 text-center">
            <Clock className="mx-auto mb-3 h-10 w-10 text-gray-300" />
            <p className="text-gray-700">You have not asked for any days off</p>
            <p className="mt-1 text-sm text-gray-500">Tap &ldquo;Ask for a day off&rdquo; above when you need one.</p>
          </div>
        ) : (
          <>
            <div>
              <h4 className="mb-2 text-sm font-medium text-gray-700">Coming up</h4>
              {upcoming.length === 0 ? (
                <p className="rounded-lg border border-gray-200 bg-gray-50 py-4 text-center text-sm text-gray-600">No days off coming up</p>
              ) : (
                <div className="space-y-2">
                  {upcoming.map((o) => (
                    <div key={o.id} className="flex items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 p-3">
                      <div className="min-w-0">
                        <p className="font-medium text-gray-900">{format(new Date(o.start_date), 'EEEE, MMM d, yyyy')}</p>
                        {o.reason && <p className="mt-0.5 truncate text-sm text-gray-600">{o.reason}</p>}
                      </div>
                      <CheckCircle className="h-5 w-5 shrink-0 text-green-600" aria-label="Saved" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {past.length > 0 && (
              <div>
                <h4 className="mb-2 text-sm font-medium text-gray-700">Earlier</h4>
                <div className="space-y-2">
                  {past.slice(0, 5).map((o) => (
                    <div key={o.id} className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 p-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-700">{format(new Date(o.start_date), 'MMM d, yyyy')}</p>
                        {o.reason && <p className="mt-0.5 truncate text-xs text-gray-500">{o.reason}</p>}
                      </div>
                    </div>
                  ))}
                  {past.length > 5 && <p className="pt-1 text-center text-xs text-gray-500">And {past.length - 5} earlier</p>}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
