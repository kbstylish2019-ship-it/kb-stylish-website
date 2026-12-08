import React from 'react';
import { cn } from '@/lib/utils';
import { BOOKING_STATUS_LABEL, isBookingStatus } from '@/lib/crm/mapping';
import type { RpcOutcome } from '@/lib/crm/mapping';

/** Shared class strings for the CRM screens (KB design tokens: navy #0B2A5B, blue #1E73BE, 12px cards, 10px controls, 44px taps). */
export const crm = {
  card: 'rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4',
  h2: 'text-base font-semibold text-[#111827]',
  muted: 'text-sm text-[#6B7280]',
  input:
    'min-h-11 w-full rounded-[10px] border border-gray-300 bg-white px-3 text-sm text-[#111827] placeholder:text-gray-400 focus:border-[var(--kb-brand-blue)] focus:outline-none focus:ring-2 focus:ring-[var(--kb-brand-blue)]/30',
  btnPrimary:
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-[var(--kb-brand)] px-4 text-sm font-semibold text-white hover:bg-[var(--kb-brand-deep)] disabled:opacity-50',
  btnGhost:
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-gray-300 bg-white px-4 text-sm font-semibold text-[#111827] hover:bg-gray-50 disabled:opacity-50',
  btnDanger:
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-[#E53935] px-4 text-sm font-semibold text-white hover:bg-[#c62f2c] disabled:opacity-50',
};

const STATUS_STYLE: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-800 ring-amber-200',
  confirmed: 'bg-blue-50 text-[var(--kb-brand-blue)] ring-blue-200',
  in_progress: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  cancelled: 'bg-gray-100 text-gray-600 ring-gray-200',
  no_show: 'bg-red-50 text-[#E53935] ring-red-200',
};

export function StatusBadge({ status }: { status: string }) {
  const label = isBookingStatus(status) ? BOOKING_STATUS_LABEL[status] : status || '—';
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1', STATUS_STYLE[status] ?? 'bg-gray-100 text-gray-600 ring-gray-200')}>
      {label}
    </span>
  );
}

export function TagChip({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex items-center rounded-full bg-[var(--kb-brand)]/5 px-2.5 py-0.5 text-xs font-medium text-[var(--kb-brand)]">{children}</span>;
}

/** The "Loyalty points" gold chip: #C49400 on light surfaces per the design system. */
export function PointsChip({ points, of }: { points: number; of?: number }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--kb-gold)]/20 px-2.5 py-0.5 text-xs font-semibold text-[#8a6700]">
      {points}
      {of ? `/${of}` : ''} ★
    </span>
  );
}

/**
 * What a CRM page shows when its data could not be loaded. The three cases are deliberately different:
 *  - not_setup: this code was deployed before the 20261202120000 migration was applied → calm "being set up"
 *  - forbidden: signed in but not an admin
 *  - error:     something actually broke — says so, never pretends the list is empty
 */
export function CrmNotice({ outcome, what }: { outcome: Exclude<RpcOutcome<unknown>, { status: 'ok' }> | { status: 'bad_shape' }; what: string }) {
  if (outcome.status === 'not_setup') {
    return (
      <div className={cn(crm.card, 'border-amber-200 bg-amber-50')} role="status" data-testid="crm-not-setup">
        <h2 className="text-base font-semibold text-amber-900">The CRM is being set up</h2>
        <p className="mt-1 text-sm text-amber-800">
          {what} will appear here as soon as the database update has been applied. Nothing is wrong with your data —
          please check back in a little while.
        </p>
      </div>
    );
  }
  if (outcome.status === 'forbidden') {
    return (
      <div className={cn(crm.card, 'border-red-200 bg-red-50')} role="alert">
        <h2 className="text-base font-semibold text-red-800">You don&apos;t have access to this</h2>
        <p className="mt-1 text-sm text-red-700">The CRM is for KB Stylish admins. Ask the account owner to add the admin role to your account.</p>
      </div>
    );
  }
  return (
    <div className={cn(crm.card, 'border-red-200 bg-red-50')} role="alert" data-testid="crm-error">
      <h2 className="text-base font-semibold text-red-800">We couldn&apos;t load {what.toLowerCase()}</h2>
      <p className="mt-1 text-sm text-red-700">
        This is a problem on our side, not an empty list. Please refresh the page; if it keeps happening, tell the
        developer and mention the time.
      </p>
      {/* plain anchor on purpose: an empty href reloads the current URL, including its filters */}
      <a href="" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-red-800 underline">
        Try again
      </a>
    </div>
  );
}
