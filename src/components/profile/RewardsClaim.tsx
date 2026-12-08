'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { friendlyLoyaltyError, type RpcResultLike } from '@/lib/loyalty/status';

/**
 * "Have a code?" box on /profile/rewards (item 7, 2 Dec 2026).
 * The web had no way to enter a salon poster code or a friend's code (only the app did), so a customer who scanned a
 * salon QR on the web got nothing. One field: a friend code starts with KB- (claim_referral_code), anything else is a
 * salon code (claim_welcome_stamp). Both RPCs enforce once-per-account, own-code and programme-paused rules; we only
 * translate their answer into plain words.
 */
export default function RewardsClaim() {
  const router = useRouter();
  const supabase = React.useMemo(() => createClient(), []);
  const [code, setCode] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = code.trim().toUpperCase();
    if (!value || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      const { data, error } =
        value.startsWith('KB-')
          ? await supabase.rpc('claim_referral_code', { p_code: value })
          : await supabase.rpc('claim_welcome_stamp', { p_branch_code: value, p_source: 'code' });
      if (error) {
        setMsg({ ok: false, text: 'We could not add your stamp right now. Please try again in a moment.' });
        return;
      }
      const r = (data || {}) as RpcResultLike;
      if (r.success) {
        setMsg({ ok: true, text: 'Your welcome stamp is in.' });
        setCode('');
        router.refresh();
      } else {
        setMsg({ ok: false, text: friendlyLoyaltyError(r) });
      }
    } catch {
      setMsg({ ok: false, text: 'We could not reach KB Stylish. Check your connection and try again.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="claim-h">
      <h2 id="claim-h" className="text-lg font-semibold text-[#111827]">
        Have a code?
      </h2>
      <p className="mt-1 text-sm text-[#6B7280]">
        Type the code from the poster at a KB Stylish salon, or a friend&apos;s code (it starts with KB-). You get one
        welcome stamp per account.
      </p>
      <form onSubmit={submit} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="reward-code" className="sr-only">
          Salon or friend code
        </label>
        <input
          id="reward-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={40}
          placeholder="e.g. KB-AB12CD"
          className="min-h-12 w-full min-w-0 rounded-[10px] border border-gray-300 bg-white px-3 font-mono text-base uppercase tracking-wider text-[#111827] focus:outline-none focus:ring-2 focus:ring-[var(--kb-brand)]"
        />
        <button
          type="submit"
          disabled={busy || !code.trim()}
          aria-busy={busy}
          className="min-h-12 shrink-0 rounded-[10px] bg-[var(--kb-brand)] px-6 font-semibold text-white hover:bg-[var(--kb-brand-mid)] disabled:opacity-60"
        >
          {busy ? 'Adding…' : 'Add my stamp'}
        </button>
      </form>
      {msg && (
        <p
          role="status"
          className={`mt-3 rounded-lg border px-3 py-2 text-sm ${msg.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}
        >
          {msg.text}
        </p>
      )}
    </section>
  );
}
