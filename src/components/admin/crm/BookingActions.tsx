'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { createClient } from '@/lib/supabase/client';
import { bookingErrorMessage } from '@/lib/crm/client';
import { bookingActions, classifyRpcError, type BookingAction } from '@/lib/crm/mapping';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import { crm } from '@/components/admin/crm/ui';

const DONE_TEXT: Record<BookingAction['status'], string> = {
  confirmed: 'Booking confirmed',
  completed: 'Marked as done',
  cancelled: 'Booking cancelled',
  no_show: 'Marked as no-show',
};

/**
 * The status buttons for one booking. Goes through crm_update_booking_status_v1 (admin check, then the same
 * update_booking_status() the stylists use: valid transitions only, history row written).
 */
export default function BookingActions({ bookingId, status, startTime, customerName }: { bookingId: string; status: string; startTime: string; customerName: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, confirmDialog, askReason] = useConfirm();
  const actions = bookingActions(status, startTime);
  if (actions.length === 0) return null;

  const run = async (a: BookingAction) => {
    let reason: string | null = null;
    if (a.status === 'cancelled') {
      reason = await askReason({
        title: `Cancel ${customerName}'s booking?`,
        description: 'The time slot is freed up. Tell us why, so the customer record is clear.',
        tone: 'danger',
        confirmLabel: 'Cancel booking',
        cancelLabel: 'Keep booking',
        reason: { label: 'Reason', placeholder: 'e.g. Customer called to cancel', minLength: 3 },
      });
      if (reason === null) return;
    } else if (a.status === 'no_show') {
      const ok = await confirm({
        title: `Mark ${customerName} as a no-show?`,
        description: 'Use this when the customer did not come. It cannot be undone.',
        confirmLabel: 'Yes, no-show',
      });
      if (!ok) return;
    }

    setBusy(a.status);
    try {
      const { data, error } = await createClient().rpc('crm_update_booking_status_v1', {
        p_booking_id: bookingId,
        p_new_status: a.status,
        p_reason: reason,
      });
      if (error) {
        const kind = classifyRpcError({ code: error.code, message: error.message });
        toast.error(kind === 'not_setup' ? 'The CRM is still being set up. Please try again later.' : kind === 'forbidden' ? "You don't have permission to do that." : 'Could not update the booking. Please try again.');
        return;
      }
      const r = data as { success?: boolean; error?: string; code?: string } | null;
      if (!r || r.success !== true) {
        toast.error(bookingErrorMessage(r?.code, r?.error || 'Could not update the booking.'));
        return;
      }
      toast.success(DONE_TEXT[a.status]);
      router.refresh();
    } catch {
      toast.error('Network problem. Check your connection and try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap gap-2" data-testid="booking-actions">
      {actions.map((a) => (
        <button
          key={a.status}
          type="button"
          disabled={busy !== null}
          onClick={() => run(a)}
          className={a.tone === 'primary' ? crm.btnPrimary : a.tone === 'danger' ? 'inline-flex min-h-11 items-center justify-center rounded-[10px] border border-[#E53935]/40 bg-white px-4 text-sm font-semibold text-[#E53935] hover:bg-red-50 disabled:opacity-50' : crm.btnGhost}
        >
          {busy === a.status ? 'Saving…' : a.label}
        </button>
      ))}
      {confirmDialog}
    </div>
  );
}
