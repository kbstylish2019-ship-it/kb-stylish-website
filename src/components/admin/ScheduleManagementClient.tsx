'use client';

import React, { useState } from 'react';
import { Calendar, Loader2, Plus, Edit, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import ScheduleModal from './ScheduleModal';

interface StylistSchedule {
  stylist_user_id: string;
  display_name: string;
  has_schedule: boolean;
  schedules: any[];
}

interface Props {
  initialSchedules: StylistSchedule[];
}

// Item 10 (2 Dec 2026): was a 4-column table that scrolled sideways at 390px, blanked the whole list with a spinner on
// every refresh, and said "Not Set" in red with no explanation. Now a card per stylist (44px buttons), the list stays
// visible while refreshing, and a failed refresh says so instead of silently keeping stale data.

export default function ScheduleManagementClient({ initialSchedules }: Props) {
  const [schedules, setSchedules] = useState<StylistSchedule[]>(initialSchedules);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedStylist, setSelectedStylist] = useState<StylistSchedule | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);

  async function refreshSchedules() {
    setIsLoading(true);
    try {
      const response = await fetch('/api/admin/schedules');
      const data = await response.json();
      if (data.success && Array.isArray(data.schedules)) {
        setSchedules(data.schedules);
        setRefreshFailed(false);
      } else {
        throw new Error(data.error || 'bad response');
      }
    } catch {
      setRefreshFailed(true);
      toast.error('Could not refresh. The list below may be out of date.');
    } finally {
      setIsLoading(false);
    }
  }

  function open(stylist: StylistSchedule, mode: 'create' | 'edit') {
    setModalMode(mode);
    setSelectedStylist(stylist);
    setIsModalOpen(true);
  }

  function handleScheduleSaved() {
    const wasEdit = modalMode === 'edit';
    setIsModalOpen(false);
    setSelectedStylist(null);
    toast.success(wasEdit ? 'Weekly hours saved.' : 'Weekly hours set.');
    refreshSchedules();
  }

  const missing = schedules.filter((s) => !s.has_schedule).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-foreground" />
          <h2 className="text-lg font-semibold text-foreground sm:text-xl">Weekly hours</h2>
        </div>
        <button
          type="button"
          onClick={refreshSchedules}
          disabled={isLoading}
          className="flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-medium text-foreground ring-1 ring-foreground/15 hover:bg-foreground/5 disabled:opacity-60"
        >
          {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
          {isLoading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {refreshFailed && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          Could not refresh. What you see may be out of date.
        </div>
      )}

      {missing > 0 && (
        <p className="text-sm text-foreground/80">
          {missing} {missing === 1 ? 'stylist has' : 'stylists have'} no weekly hours yet, so customers cannot book {missing === 1 ? 'them' : 'them'}.
        </p>
      )}

      {schedules.length === 0 ? (
        <div className="rounded-2xl border border-foreground/10 bg-foreground/5 py-12 text-center">
          <Calendar className="mx-auto mb-3 h-12 w-12 text-foreground/20" />
          <p className="text-foreground/70">No stylists found</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {schedules.map((s) => (
            <li
              key={s.stylist_user_id}
              className="flex flex-col gap-3 rounded-2xl border border-foreground/10 bg-foreground/5 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">{s.display_name}</p>
                {s.has_schedule ? (
                  <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-300">
                    Works {s.schedules.length} {s.schedules.length === 1 ? 'day' : 'days'} a week
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-red-700 dark:text-red-300">No hours set yet</p>
                )}
              </div>
              {s.has_schedule ? (
                <button
                  type="button"
                  onClick={() => open(s, 'edit')}
                  className="flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium text-foreground ring-1 ring-foreground/15 hover:bg-foreground/5"
                >
                  <Edit className="h-4 w-4" />
                  Change hours
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => open(s, 'create')}
                  className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--kb-primary-brand)] px-4 text-sm font-medium text-white hover:opacity-90"
                >
                  <Plus className="h-4 w-4" />
                  Set hours
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {selectedStylist && (
        <ScheduleModal
          isOpen={isModalOpen}
          mode={modalMode}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedStylist(null);
          }}
          stylist={selectedStylist}
          onSuccess={handleScheduleSaved}
        />
      )}
    </div>
  );
}
