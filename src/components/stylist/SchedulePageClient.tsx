'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/custom-ui';
import { Plus } from 'lucide-react';
import WeeklyScheduleView from './WeeklyScheduleView';
import OverrideHistoryList from './OverrideHistoryList';
import TimeOffRequestModal from './TimeOffRequestModal';

interface SchedulePageClientProps {
  userId: string;
}

/**
 * Schedule page: see your week, ask for a day off. No monthly limit on days off (stylists are salaried).
 * Light theme to match the stylist dashboard (Build C, 2 Dec 2026).
 */
export default function SchedulePageClient({ userId }: SchedulePageClientProps) {
  const [showModal, setShowModal] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  function handleOverrideCreated() {
    setRefreshKey((prev) => prev + 1);
    setShowModal(false);
  }

  return (
    <div className="space-y-4 p-3 sm:p-4">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">My working hours</h1>
          <p className="mt-1 text-xs text-gray-600 sm:text-sm">
            See your week and ask for a day off. Customers cannot book you on days you are off.
          </p>
        </div>
        <Button onClick={() => setShowModal(true)} size="lg" className="flex min-h-12 w-full items-center justify-center gap-2 sm:w-auto">
          <Plus className="h-4 w-4" />
          Ask for a day off
        </Button>
      </div>

      <WeeklyScheduleView userId={userId} refreshKey={refreshKey} />
      <OverrideHistoryList userId={userId} refreshKey={refreshKey} />

      <TimeOffRequestModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSuccess={handleOverrideCreated}
        userId={userId}
      />
    </div>
  );
}
