import React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Wallet, Clock, CheckCircle, AlertCircle } from "lucide-react";
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import PayoutRequestButton from "@/components/vendor/PayoutRequestButton";
import CancelPayoutRequestButton from "@/components/vendor/CancelPayoutRequestButton";
import VendorSidebar from '@/components/vendor/VendorSidebar';

const isTest = process.env.NODE_ENV === "test";

let DashboardLayout: React.ComponentType<any>;
let StatCard: React.ComponentType<any>;

if (isTest) {
  DashboardLayout = require("@/components/layout/DashboardLayout").default;
  StatCard = require("@/components/vendor/StatCard").default;
} else {
  DashboardLayout = dynamic(() => import("@/components/layout/DashboardLayout"));
  StatCard = dynamic(() => import("@/components/vendor/StatCard"));
}

async function createClient() {
  const cookieStore = await cookies();
  
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Ignore - Server Component limitation
          }
        },
      },
    }
  );
}

export default async function VendorPayoutsPage() {
  // 1. Verify authentication
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  
  if (userError || !user) {
    redirect('/auth/login?redirect=/vendor/payouts');
  }
  
  // 2. Verify vendor role
  const userRoles = user.user_metadata?.user_roles || user.app_metadata?.user_roles || [];
  if (!userRoles.includes('vendor')) {
    redirect('/');
  }

  // Fetch real payout data
  const { getVendorPayouts } = await import('@/actions/vendor/payouts');
  const payoutData = await getVendorPayouts();

  // Fetch vendor profile for payment methods
  const { data: vendorProfile } = await supabase
    .from('vendor_profiles')
    .select('bank_account_name, bank_account_number, bank_name, esewa_number, khalti_number')
    .eq('user_id', user.id)
    .single();

  if (!payoutData) {
    return (
      <DashboardLayout title="Payouts" sidebar={<VendorSidebar userId={user.id} />}>
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
          <h2 className="text-lg font-semibold text-red-700">Failed to Load Payouts</h2>
          <p className="mt-2 text-sm text-red-600">
            Unable to fetch payout data. Please refresh the page or try again later.
          </p>
        </div>
      </DashboardLayout>
    );
  }

  const { payouts, requests, summary, available_balance } = payoutData;

  const npr = (cents: number) => `NPR ${(cents / 100).toLocaleString('en-IN')}`;
  const day = (iso: string) =>
    new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kathmandu' });
  const methodLabel = (m: string | null | undefined) =>
    ({ bank_transfer: 'Bank transfer', esewa: 'eSewa', khalti: 'Khalti' } as Record<string, string>)[m ?? ''] ?? (m ?? '-');

  // Plain-words statuses. A request is "what you asked for"; a payout is "what we sent".
  const STATUS: Record<string, { label: string; tone: 'green' | 'amber' | 'blue' | 'red' | 'gray'; hint?: string }> = {
    'payout:completed': { label: 'Paid', tone: 'green' },
    'payout:processing': { label: 'Being sent', tone: 'amber', hint: 'Money is on its way to your account.' },
    'payout:pending': { label: 'Preparing', tone: 'amber' },
    'payout:failed': { label: 'Failed', tone: 'red', hint: 'The transfer did not go through. Contact support.' },
    'request:pending': { label: 'Waiting for approval', tone: 'amber', hint: 'We review requests on working days.' },
    'request:approved': { label: 'Approved', tone: 'blue', hint: 'Approved. The payment will follow.' },
    'request:rejected': { label: 'Not approved', tone: 'red' },
    'request:cancelled': { label: 'Cancelled', tone: 'gray' },
  };
  const TONE = {
    green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    amber: 'bg-amber-50 text-amber-800 ring-amber-200',
    blue: 'bg-blue-50 text-blue-700 ring-blue-200',
    red: 'bg-red-50 text-red-700 ring-red-200',
    gray: 'bg-gray-100 text-gray-600 ring-gray-200',
  } as const;
  const statusOf = (type: 'payout' | 'request', status: string) =>
    STATUS[`${type}:${status}`] ?? { label: status, tone: 'gray' as const };

  // Combine payouts and requests for display
  const allTransactions = [
    ...payouts.map(p => ({
      id: p.id,
      date: p.created_at,
      amount: p.net_amount_cents,
      status: p.status,
      method: p.payment_method,
      note: p.payment_reference ? `Reference: ${p.payment_reference}` : null,
      type: 'payout' as const,
    })),
    // approve_payout_request inserts a 'completed' payouts row in the same step (checked in db-dump/schema.sql 2 Dec 2026),
    // so an approved request is already listed as a Paid payment. Showing both would list the same money twice.
    ...requests.filter(r => r.status !== 'approved').map(r => ({
      id: r.id,
      date: r.created_at,
      amount: r.requested_amount_cents,
      status: r.status,
      method: r.payment_method,
      note: r.rejection_reason ? `Reason: ${r.rejection_reason}` : null,
      type: 'request' as const,
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const ab = available_balance as typeof available_balance & { pending_requests_cents?: number };
  const requestedCents = ab.pending_requests_cents ?? 0;
  const minPayoutCents = 100000;
  const hasPending = requests.some(r => r.status === 'pending');

  return (
    <DashboardLayout title="Payouts" sidebar={<VendorSidebar userId={user.id} />}>
      {/* Back Button */}
      <div className="mb-4">
        <Link
          href="/vendor/dashboard"
          className="inline-flex min-h-11 items-center gap-2 text-sm text-gray-600 transition-colors hover:text-gray-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          title="Available to withdraw"
          value={npr(ab.pending_payout_cents)}
          subtitle={
            ab.pending_payout_cents >= minPayoutCents
              ? 'You can request this now'
              : `Minimum to withdraw is ${npr(minPayoutCents)}`
          }
          icon={<Clock className="h-5 w-5 text-amber-500" />}
        />
        <StatCard
          title="Paid to you so far"
          value={npr(summary.total_paid_cents)}
          subtitle="All time"
          icon={<Wallet className="h-5 w-5 text-emerald-600" />}
        />
        <StatCard
          title="Paid this month"
          value={npr(summary.this_month_cents)}
          subtitle={new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'Asia/Kathmandu' })}
          icon={<CheckCircle className="h-5 w-5 text-[var(--kb-brand-blue)]" />}
        />
      </div>

      {/* How the available figure is worked out */}
      <section className="mt-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5" aria-labelledby="how-h">
        <h2 id="how-h" className="text-base font-semibold text-gray-900">How your balance is worked out</h2>
        <dl className="mt-3 divide-y divide-gray-100 text-sm">
          <div className="flex items-center justify-between gap-3 py-2">
            <dt className="text-gray-600">Sales that reached the customer</dt>
            <dd className="shrink-0 font-medium tabular-nums text-gray-900">{npr(ab.delivered_gmv_cents)}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 py-2">
            <dt className="text-gray-600">KB Stylish fee (15%)</dt>
            <dd className="shrink-0 font-medium tabular-nums text-gray-900">- {npr(ab.platform_fees_cents)}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 py-2">
            <dt className="text-gray-600">Already paid or being sent</dt>
            <dd className="shrink-0 font-medium tabular-nums text-gray-900">- {npr(ab.already_paid_cents)}</dd>
          </div>
          {requestedCents > 0 && (
            <div className="flex items-center justify-between gap-3 py-2">
              <dt className="text-gray-600">Waiting for approval (requested)</dt>
              <dd className="shrink-0 font-medium tabular-nums text-gray-900">- {npr(requestedCents)}</dd>
            </div>
          )}
          <div className="flex items-center justify-between gap-3 py-2">
            <dt className="font-semibold text-gray-900">Available to withdraw</dt>
            <dd className="shrink-0 font-semibold tabular-nums text-gray-900">{npr(ab.pending_payout_cents)}</dd>
          </div>
        </dl>
        <p className="mt-2 text-xs text-gray-500">Only orders marked Delivered count. Cancelled and returned orders are not included.</p>

        <div className="mt-4">
          <PayoutRequestButton availableBalanceCents={ab.pending_payout_cents} />
          {hasPending && (
            <p className="mt-2 text-xs text-gray-600">You already have a request waiting for approval. You can send a new one after it is processed.</p>
          )}
        </div>
      </section>

      {/* History */}
      <section className="mt-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5" aria-labelledby="hist-h">
        <h2 id="hist-h" className="text-base font-semibold text-gray-900">Requests and payments</h2>

        {allTransactions.length === 0 ? (
          <div className="py-10 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gray-100">
              <Wallet className="h-7 w-7 text-gray-400" />
            </div>
            <h3 className="text-base font-medium text-gray-900">No payouts yet</h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-gray-600">
              Once your orders are delivered and your balance reaches {npr(minPayoutCents)}, tap Request Payout above.
              Every request and payment will be listed here.
            </p>
          </div>
        ) : (
          <>
            {/* Phone: cards */}
            <ul className="mt-3 space-y-3 md:hidden">
              {allTransactions.map(t => {
                const st = statusOf(t.type, t.status);
                return (
                  <li key={`${t.type}-${t.id}`} className="rounded-xl border border-gray-200 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-base font-semibold tabular-nums text-gray-900">{npr(t.amount)}</p>
                        <p className="text-xs text-gray-500">
                          {t.type === 'request' ? 'Request' : 'Payment'} · {day(t.date)} · {methodLabel(t.method)}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ring-1 ${TONE[st.tone]}`}>{st.label}</span>
                    </div>
                    {(st.hint || t.note) && (
                      <p className="mt-2 text-xs text-gray-600">{t.note ?? st.hint}</p>
                    )}
                    {t.type === 'request' && t.status === 'pending' && (
                      <div className="mt-2"><CancelPayoutRequestButton requestId={t.id} /></div>
                    )}
                  </li>
                );
              })}
            </ul>

            {/* Tablet / desktop: table */}
            <div className="mt-3 hidden w-full overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-xs font-medium uppercase text-gray-500">
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Amount</th>
                    <th className="px-3 py-2">Sent to</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {allTransactions.map(t => {
                    const st = statusOf(t.type, t.status);
                    return (
                      <tr key={`${t.type}-${t.id}`}>
                        <td className="px-3 py-3 text-gray-700">{day(t.date)}</td>
                        <td className="px-3 py-3 text-gray-700">{t.type === 'request' ? 'Request' : 'Payment'}</td>
                        <td className="px-3 py-3 font-semibold tabular-nums text-gray-900">{npr(t.amount)}</td>
                        <td className="px-3 py-3 text-gray-700">{methodLabel(t.method)}</td>
                        <td className="px-3 py-3">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ring-1 ${TONE[st.tone]}`}>
                            {st.tone === 'green' ? <CheckCircle className="h-3 w-3" /> : st.tone === 'red' ? <AlertCircle className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                            {st.label}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-xs text-gray-600">
                          {t.note ?? st.hint ?? '-'}
                          {t.type === 'request' && t.status === 'pending' && (
                            <div className="mt-1"><CancelPayoutRequestButton requestId={t.id} /></div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Info Banner */}
      <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-4">
        <div className="flex gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-blue-500" />
          <div className="text-sm">
            <p className="font-medium text-blue-800">How payouts work</p>
            <p className="mt-1 text-blue-700">
              You can request a payout once your available balance is at least {npr(minPayoutCents)}. One request can be open at a time.
              You can cancel a request while it is still waiting for approval.
            </p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
