'use client';

import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { createClient } from '@/lib/supabase/client';
import { useConfirm } from '@/components/admin/ConfirmDialog';

/**
 * Self-service account deletion (QA S-06). The `delete-account` edge function already exists (Google Play / App
 * Store require it) but nothing on the website linked to it. It anonymises the profile, clears addresses and the
 * cart, and disables the login. Vendor and stylist accounts are refused by the function with BUSINESS_ACCOUNT
 * (their payouts and bookings must be settled first) — we show its message as-is.
 */
export default function DeleteAccountCard() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, confirmDialog, askReason] = useConfirm();

  const run = async () => {
    const ok = await confirm({
      title: 'Delete your account?',
      description: 'Your name, saved addresses and cart are removed and you can no longer sign in. Orders already placed are kept for our records. This cannot be undone.',
      tone: 'danger',
      confirmLabel: 'Yes, delete my account',
      cancelLabel: 'Keep my account',
    });
    if (!ok) return;
    const reason = (await askReason({
      title: 'One last thing (optional)',
      description: 'Why are you leaving? This helps us improve.',
      confirmLabel: 'Delete account',
      cancelLabel: 'Skip',
      tone: 'danger',
      reason: { label: 'Reason', placeholder: 'Optional', minLength: 0 },
    })) ?? '';

    setBusy(true);
    setMessage(null);
    try {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setMessage('Please sign in again, then try once more.');
        return;
      }
      const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/delete-account`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json', apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
        body: JSON.stringify({ confirm: true, reason: reason || null }),
      });
      const body = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string; error_code?: string };
      if (!res.ok || body.success === false) {
        setMessage(body.error || 'We could not delete your account right now. Please try again, or contact support.');
        return;
      }
      toast.success('Your account has been deleted');
      await supabase.auth.signOut({ scope: 'local' });
      window.location.assign('/');
    } catch {
      setMessage('Network problem. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="del-h" data-testid="delete-account-card">
      <h2 id="del-h" className="text-lg font-semibold text-[#111827]">
        Delete account
      </h2>
      {!open ? (
        <p className="mt-1 text-sm text-[#6B7280]">
          Want to leave?{' '}
          <button type="button" onClick={() => setOpen(true)} className="min-h-11 font-semibold text-[#E53935] hover:underline">
            Delete my account
          </button>
        </p>
      ) : (
        <div className="mt-2">
          <p className="text-sm text-[#6B7280]">Deleting your account removes your personal details and signs you out for good.</p>
          {message && (
            <p className="mt-2 rounded-[10px] bg-red-50 p-3 text-sm text-red-700" role="alert">
              {message}
            </p>
          )}
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={busy} onClick={run} className="min-h-11 rounded-[10px] bg-[#E53935] px-4 text-sm font-semibold text-white hover:bg-[#c62f2c] disabled:opacity-50">
              {busy ? 'Deleting…' : 'Delete my account'}
            </button>
            <button type="button" disabled={busy} onClick={() => { setOpen(false); setMessage(null); }} className="min-h-11 rounded-[10px] border border-gray-300 px-4 text-sm font-semibold text-[#111827] hover:bg-gray-50">
              Cancel
            </button>
          </div>
        </div>
      )}
      {confirmDialog}
    </section>
  );
}
