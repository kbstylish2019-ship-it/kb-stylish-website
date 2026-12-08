import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { mapLoyaltyStatus } from '@/lib/crm/profile';
import { formatKtmDate } from '@/lib/crm/mapping';
import { howToEarn, mapLoyaltyDetail, usableVouchers } from '@/lib/loyalty/status';
import LoyaltyCard from '@/components/profile/LoyaltyCard';
import RewardsClaim from '@/components/profile/RewardsClaim';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'My rewards' };

/**
 * /profile/rewards (item 7, 2 Dec 2026): stamps, free bookings waiting, history in plain words, how to earn, and a
 * box for a salon/friend code. Before this the web showed one small card and no history, and had no way to enter a code.
 * Data: get_my_loyalty_status() (last 10 ledger rows) + get_my_referral_code(). A failed lookup says so; it is never
 * shown as "no stamps yet".
 */
export default async function RewardsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/auth/login?redirect=/profile/rewards');

  const [statusRes, codeRes] = await Promise.all([supabase.rpc('get_my_loyalty_status'), supabase.rpc('get_my_referral_code')]);
  const failed = !!statusRes.error;
  const detail = failed ? null : mapLoyaltyDetail(statusRes.data);
  const card = failed ? null : mapLoyaltyStatus(statusRes.data);
  const codeData = codeRes.error ? null : (codeRes.data as { code?: unknown } | null);
  const code = codeData && typeof codeData.code === 'string' ? codeData.code : null;
  const vouchers = detail ? usableVouchers(detail.vouchers) : [];

  return (
    <div className="min-h-screen bg-[#F5F6F8]">
      <div className="border-b border-gray-200 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
          <Link href="/profile" className="text-sm font-medium text-[var(--kb-brand)] hover:underline">
            ← My account
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-[#111827] sm:text-3xl">My rewards</h1>
          <p className="mt-1 text-sm text-[#6B7280]">Collect a stamp for every completed stylist booking. Your next one is free.</p>
        </div>
      </div>

      <div className="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6">
        {failed && (
          <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            We could not load your stamps just now. They are safe. Please refresh in a moment.
          </p>
        )}

        <LoyaltyCard loyalty={card} code={code} hideMoreLink />

        {vouchers.length > 0 && (
          <section className="rounded-xl border border-[#C49400]/40 bg-[#FFF8DB] p-4 shadow-sm sm:p-6" aria-labelledby="vouchers-h">
            <h2 id="vouchers-h" className="text-lg font-semibold text-[#111827]">
              Free booking{vouchers.length === 1 ? '' : 's'} waiting
            </h2>
            <p className="mt-1 text-sm text-[#5c4300]">
              Choose a stylist and time as usual. In your cart, tap <strong>Use my free booking</strong> instead of paying.
              {detail?.rewardMaxValueCents != null && ` It covers a booking up to Rs ${Math.floor(detail.rewardMaxValueCents / 100).toLocaleString('en-IN')}.`}
            </p>
            <ul className="mt-3 space-y-1.5 text-sm text-[#111827]">
              {vouchers.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2">
                  <span>Free stylist booking</span>
                  <span className="text-xs text-[#6B7280]">{v.expiresAt ? `Use before ${formatKtmDate(v.expiresAt)}` : 'No expiry date'}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/book-a-stylist"
              className="mt-4 flex min-h-12 items-center justify-center rounded-[10px] bg-[var(--kb-brand)] px-6 font-semibold text-white hover:bg-[var(--kb-brand-mid)]"
            >
              Book a stylist
            </Link>
          </section>
        )}

        <RewardsClaim />

        <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="earn-h">
          <h2 id="earn-h" className="text-lg font-semibold text-[#111827]">
            How to earn
          </h2>
          <ol className="mt-3 space-y-3">
            {howToEarn(detail?.stampsRequired ?? 5).map((s, i) => (
              <li key={s.title} className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--kb-gold)] text-sm font-bold text-[#5c4300]">{i + 1}</span>
                <span className="min-w-0 text-sm text-[#111827]">
                  <span className="block font-semibold">{s.title}</span>
                  <span className="text-[#6B7280]">{s.body}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-[#6B7280]">Product orders from the shop do not earn stamps.</p>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="history-h">
          <h2 id="history-h" className="text-lg font-semibold text-[#111827]">
            Recent activity
          </h2>
          {!detail ? (
            <p className="mt-2 text-sm text-[#6B7280]">Your activity could not be loaded.</p>
          ) : detail.history.length === 0 ? (
            <p className="mt-2 text-sm text-[#6B7280]">Nothing yet. Your first stamp will show up here.</p>
          ) : (
            <ul className="mt-2 divide-y divide-gray-100">
              {detail.history.map((h) => (
                <li key={h.key} className="flex items-start justify-between gap-3 py-3">
                  <span className="min-w-0 text-sm text-[#111827]">
                    <span className="block">{h.title}</span>
                    {h.when && <span className="text-xs text-[#6B7280]">{formatKtmDate(h.when)}</span>}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      h.tone === 'gain' ? 'bg-emerald-50 text-emerald-800' : h.tone === 'spend' ? 'bg-amber-50 text-amber-900' : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {h.stampsDelta !== 0
                      ? `${h.stampsDelta > 0 ? '+' : ''}${h.stampsDelta} stamp${Math.abs(h.stampsDelta) === 1 ? '' : 's'}`
                      : h.rewardDelta !== 0
                        ? `${h.rewardDelta > 0 ? '+' : ''}${h.rewardDelta} free booking`
                        : '—'}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {detail && detail.history.length >= 10 && <p className="mt-2 text-xs text-[#6B7280]">Showing your 10 most recent updates.</p>}
        </section>
      </div>
    </div>
  );
}
