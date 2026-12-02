'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, UserPlus, EyeOff, Eye, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

/**
 * Stylist list for admins (Build C, 2 Dec 2026). Written for non-technical staff on a phone:
 *  - Deactivate = hide from booking, keep all history. Reversible ("Show again").
 *  - Delete = only when the stylist never had a booking. If they did, we say so and offer Deactivate instead.
 * Every action asks first, in plain words. The database is the final judge of "has bookings" (the API refuses), so the
 * list never guesses from a possibly stale count.
 */
export interface StylistRow {
  user_id: string;
  display_name: string | null;
  title: string | null;
  is_active: boolean | null;
  deactivated_at: string | null;
  total_bookings: number | null;
  rating_average: number | null;
}

type Pending =
  | { kind: 'deactivate' | 'reactivate' | 'delete'; row: StylistRow }
  | { kind: 'has_bookings'; row: StylistRow; message: string }
  | null;

export default function StylistListClient({ initial }: { initial: StylistRow[] }) {
  const router = useRouter();
  const [rows, setRows] = useState<StylistRow[]>(initial);
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameOf = (r: StylistRow) => r.display_name || 'this stylist';
  const active = rows.filter((r) => r.is_active !== false);
  const inactive = rows.filter((r) => r.is_active === false);

  function close() {
    if (busy) return;
    setPending(null);
    setError(null);
  }

  async function setActive(row: StylistRow, isActive: boolean) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/stylists/toggle-active', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: row.user_id, is_active: isActive }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error('failed');
      setRows((prev) => prev.map((r) => (r.user_id === row.user_id ? { ...r, is_active: isActive, deactivated_at: isActive ? null : new Date().toISOString() } : r)));
      toast.success(isActive ? `${nameOf(row)} can be booked again` : `${nameOf(row)} is hidden from booking`);
      setPending(null);
      router.refresh();
    } catch {
      setError("We couldn't save that change. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteStylist(row: StylistRow) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/stylists/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: row.user_id }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && data.code === 'HAS_BOOKINGS') {
        setPending({ kind: 'has_bookings', row, message: data.error || `${nameOf(row)} has bookings, so they cannot be deleted.` });
        return;
      }
      if (!res.ok || !data.success) {
        setError(data.error || "We couldn't delete this stylist. Please try again.");
        return;
      }
      setRows((prev) => prev.filter((r) => r.user_id !== row.user_id));
      toast.success(`${nameOf(row)} was deleted`);
      setPending(null);
      router.refresh();
    } catch {
      setError("We couldn't delete this stylist. Please check your internet and try again.");
    } finally {
      setBusy(false);
    }
  }

  function card(r: StylistRow) {
    const isActive = r.is_active !== false;
    return (
      <li key={r.user_id} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-gray-900">{r.display_name || 'Unnamed stylist'}</p>
            <p className="text-sm text-gray-600">
              {r.title || 'Stylist'}
              {typeof r.total_bookings === 'number' ? ` · ${r.total_bookings} booking${r.total_bookings === 1 ? '' : 's'} so far` : ''}
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              isActive ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700'
            }`}
          >
            {isActive ? 'Can be booked' : 'Hidden from booking'}
          </span>
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          {isActive ? (
            <button
              type="button"
              onClick={() => setPending({ kind: 'deactivate', row: r })}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-800 hover:bg-gray-50"
            >
              <EyeOff className="h-4 w-4" /> Hide from booking
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setPending({ kind: 'reactivate', row: r })}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-800 hover:bg-gray-50"
            >
              <Eye className="h-4 w-4" /> Show again
            </button>
          )}
          <button
            type="button"
            onClick={() => setPending({ kind: 'delete', row: r })}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-red-300 bg-white px-4 text-sm font-medium text-red-700 hover:bg-red-50"
          >
            <Trash2 className="h-4 w-4" /> Delete
          </button>
        </div>
      </li>
    );
  }

  const dialog = (() => {
    if (!pending) return null;
    const n = nameOf(pending.row);
    switch (pending.kind) {
      case 'deactivate':
        return {
          title: `Hide ${n} from booking?`,
          body: `Customers will no longer be able to book ${n}. Their past bookings and history are kept. You can show them again at any time.`,
          confirm: 'Yes, hide',
          danger: false,
          run: () => setActive(pending.row, false),
        };
      case 'reactivate':
        return {
          title: `Let customers book ${n} again?`,
          body: `${n} will appear for booking again.`,
          confirm: 'Yes, show again',
          danger: false,
          run: () => setActive(pending.row, true),
        };
      case 'delete':
        return {
          title: `Delete ${n}?`,
          body: `This removes ${n} for good. It only works if they never had a booking. If they have bookings, we will keep them and you can hide them instead.`,
          confirm: 'Yes, delete',
          danger: true,
          run: () => deleteStylist(pending.row),
        };
      case 'has_bookings':
        return {
          title: `${n} cannot be deleted`,
          body: `${pending.message} Hiding keeps the history and stops new bookings.`,
          confirm: 'Hide from booking instead',
          danger: false,
          run: () => setActive(pending.row, false),
        };
    }
  })();

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Stylists</h1>
          <p className="mt-1 text-sm text-gray-600">
            If someone leaves, choose &ldquo;Hide from booking&rdquo;. It keeps their history. Delete is only for people who never had a booking.
          </p>
        </div>
        <Link
          href="/admin/stylists/onboard"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700 sm:w-auto"
        >
          <UserPlus className="h-4 w-4" /> Add a stylist
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <p className="text-gray-700">There are no stylists yet.</p>
        </div>
      ) : (
        <>
          <section aria-labelledby="active-heading">
            <h2 id="active-heading" className="mb-3 text-lg font-semibold text-gray-900">Working ({active.length})</h2>
            {active.length === 0 ? (
              <p className="rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-600">No stylists can be booked right now.</p>
            ) : (
              <ul className="space-y-3">{active.map(card)}</ul>
            )}
          </section>
          {inactive.length > 0 && (
            <section aria-labelledby="inactive-heading">
              <h2 id="inactive-heading" className="mb-3 text-lg font-semibold text-gray-900">Hidden from booking ({inactive.length})</h2>
              <ul className="space-y-3">{inactive.map(card)}</ul>
            </section>
          )}
        </>
      )}

      {dialog && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-labelledby="stylist-dialog-title">
          <div className="fixed inset-0 bg-black/50" onClick={close} />
          <div className="relative z-50 w-full rounded-t-2xl bg-white p-5 shadow-xl sm:max-w-md sm:rounded-2xl">
            <h2 id="stylist-dialog-title" className="text-lg font-semibold text-gray-900">{dialog.title}</h2>
            <p className="mt-2 text-sm text-gray-700">{dialog.body}</p>
            {error && (
              <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>
            )}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={close}
                disabled={busy}
                className="min-h-11 rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50"
              >
                No, go back
              </button>
              <button
                type="button"
                onClick={dialog.run}
                disabled={busy}
                className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium text-white disabled:opacity-50 ${
                  dialog.danger ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {dialog.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
