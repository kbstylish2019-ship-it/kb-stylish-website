import React from "react";
import dynamicImport from "next/dynamic";
import { redirect } from "next/navigation";
import { Clock, CheckCircle, XCircle, Wallet } from "lucide-react";
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { getAdminPayoutRequests, type PayoutRequest } from "@/actions/admin/payouts";
import PayoutRequestsTable from "@/components/admin/PayoutRequestsTable";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { countOrDash, formatKtmDate, nprFromCents, sumCents } from "@/lib/admin/money";

// Force dynamic rendering - no caching
export const dynamic = 'force-dynamic';
export const revalidate = 0;

const isTest = process.env.NODE_ENV === "test";

let DashboardLayout: React.ComponentType<any>;

if (isTest) {
  DashboardLayout = require("@/components/layout/DashboardLayout").default;
} else {
  DashboardLayout = dynamicImport(() => import("@/components/layout/DashboardLayout"));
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

type StatusRow = { status: string; requested_amount_cents: number | null };

/**
 * Admin payouts (vendors only — stylists are salaried, there are no stylist payouts).
 * Item 11, 2 Dec 2026. The old page counted rows with `.length` of three separate queries, so a failed query
 * printed "0" exactly like a genuinely empty one. Now one query feeds every tile, and if it fails the tiles say
 * "—" and an error banner appears, so a zero always means zero. Pending + Approved + Rejected always add up to
 * "All requests" because they come from the same rows.
 */
export default async function AdminPayoutsPage() {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect('/auth/login?redirect=/admin/payouts');
  }

  // Authority is the database, not user_metadata (which the user can edit about themselves).
  const { data: isAdmin, error: roleError } = await supabase.rpc('user_has_role', { user_uuid: user.id, role_name: 'admin' });
  if (roleError || !isAdmin) {
    redirect('/');
  }

  const [pendingRequests, approvedRequests, rejectedRequests, statsRes] = await Promise.all([
    getAdminPayoutRequests('pending'),
    getAdminPayoutRequests('approved'),
    getAdminPayoutRequests('rejected'),
    supabase.from('payout_requests').select('status, requested_amount_cents').limit(5000),
  ]);

  const rows: StatusRow[] | null = statsRes.error ? null : ((statsRes.data as StatusRow[] | null) ?? []);
  const of = (s: string) => (rows ?? []).filter((r) => r.status === s);
  const pending = of('pending');
  const approved = of('approved');
  const rejected = of('rejected');

  const tile = (n: number | null) => (rows === null ? '—' : countOrDash(n));
  const money = (list: StatusRow[]) => (rows === null ? '—' : nprFromCents(sumCents(list.map((r) => r.requested_amount_cents))));

  const processed: PayoutRequest[] = [...(approvedRequests ?? []), ...(rejectedRequests ?? [])]
    .sort((a, b) => new Date(b.reviewed_at ?? b.created_at).getTime() - new Date(a.reviewed_at ?? a.created_at).getTime())
    .slice(0, 20);

  const tiles = [
    { label: 'Waiting for you', count: tile(pending.length), amount: money(pending), icon: Clock, tone: 'border-amber-500/20 bg-amber-500/10', iconTone: 'bg-amber-500/20 text-amber-400' },
    { label: 'Approved', count: tile(approved.length), amount: money(approved), icon: CheckCircle, tone: 'border-emerald-500/20 bg-emerald-500/10', iconTone: 'bg-emerald-500/20 text-emerald-400' },
    { label: 'Rejected', count: tile(rejected.length), amount: money(rejected), icon: XCircle, tone: 'border-red-500/20 bg-red-500/10', iconTone: 'bg-red-500/20 text-red-400' },
    { label: 'All requests', count: tile((rows ?? []).length), amount: money(rows ?? []), icon: Wallet, tone: 'border-white/10 bg-white/5', iconTone: 'bg-white/10 text-foreground/70' },
  ];

  return (
    <DashboardLayout title="Payout Requests" sidebar={<AdminSidebar />}>
      <p className="mb-5 text-sm text-foreground/60">
        Vendors ask to be paid out of their sales here. Pay the vendor first, then approve the request. Stylists are on salary and do not appear on this page.
      </p>

      {rows === null && (
        <div role="alert" className="mb-5 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
          The totals could not be loaded, so they show “—” instead of 0. Refresh the page to try again.
        </div>
      )}

      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className={`rounded-2xl border p-4 ring-1 ring-white/5 ${t.tone}`}>
            <div className="flex items-center gap-3">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${t.iconTone}`}>
                <t.icon className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <div className="text-xs text-foreground/70">{t.label}</div>
                <div className="text-2xl font-bold leading-tight">{t.count}</div>
              </div>
            </div>
            <div className="mt-2 truncate text-sm text-foreground/70">{t.amount}</div>
          </div>
        ))}
      </div>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Waiting for you{pendingRequests ? ` (${pendingRequests.length})` : ''}</h2>
        {pendingRequests === null ? (
          <div role="alert" className="rounded-2xl border border-red-500/20 bg-red-500/10 p-6">
            <h3 className="font-semibold text-red-400">Could not load the requests</h3>
            <p className="mt-2 text-sm text-red-300">Please refresh the page. If it keeps happening, tell the person who looks after the website.</p>
          </div>
        ) : (
          <PayoutRequestsTable requests={pendingRequests} />
        )}
      </section>

      <section className="mt-10">
        <h2 className="mb-4 text-xl font-semibold">Recently handled</h2>
        {approvedRequests === null || rejectedRequests === null ? (
          <p className="text-sm text-foreground/60">The history could not be loaded. Refresh to try again.</p>
        ) : processed.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center text-sm text-foreground/60">Nothing has been approved or rejected yet.</div>
        ) : (
          <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-white/5">
            {processed.map((p) => {
              const ok = p.status === 'approved';
              return (
                <li key={p.request_id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 p-4">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{p.vendor_name || 'Unknown vendor'}</div>
                    <div className="text-xs text-foreground/60">
                      {formatKtmDate(p.reviewed_at ?? p.created_at)}
                      {!ok && p.rejection_reason ? ` · ${p.rejection_reason}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold">{nprFromCents(p.requested_amount_cents)}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs ring-1 ${ok ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30' : 'bg-red-500/15 text-red-300 ring-red-500/30'}`}>
                      {ok ? 'Approved' : 'Rejected'}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </DashboardLayout>
  );
}
