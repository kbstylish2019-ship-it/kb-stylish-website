'use client';

import React from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

/**
 * Sign-up / claim actions for a friend's referral link (QA W-08, 2 Dec 2026).
 *
 * Attribution already exists: public.claim_referral_code(p_code) (authenticated only) records the referral and gives
 * the new customer their welcome stamp; the friend earns a stamp when this person finishes their first paid booking.
 * The app calls it from Profile -> Rewards. The web had no way in, so this page:
 *   - signed out: "Create my account" -> /auth/login?mode=register&redirect=/join/<code>, which lands back here signed in
 *   - signed in: one button that calls claim_referral_code with the code. All checks (own code, already claimed,
 *     programme paused) are the RPC's; its own message is shown.
 */
export default function ReferralJoinActions({ code, kind = 'friend' }: { code: string; kind?: 'friend' | 'salon' }) {
  const supabase = React.useMemo(() => createClient(), []);
  const [signedIn, setSignedIn] = React.useState<boolean | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState<{ ok: boolean; text: string } | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (!cancelled) setSignedIn(Boolean(data.user));
      })
      .catch(() => {
        if (!cancelled) setSignedIn(false);
      });
    return () => {
      cancelled = true;
    };
  }, [supabase]);

  const back = `/join/${encodeURIComponent(code)}`;

  const claim = async () => {
    if (busy) return;
    setBusy(true);
    setResult(null);
    try {
      // Item 7 (2 Dec 2026): a salon poster QR used to have no web claim (only the app could call claim_welcome_stamp).
      const { data, error } =
        kind === 'salon'
          ? await supabase.rpc('claim_welcome_stamp', { p_branch_code: code, p_source: 'qr' })
          : await supabase.rpc('claim_referral_code', { p_code: code });
      if (error) {
        setResult({ ok: false, text: 'We could not add your welcome stamp right now. Please try again in a moment.' });
        return;
      }
      const r = (data || {}) as { success?: boolean; error?: string; current_stamps?: number; stamps_required?: number };
      if (r.success) {
        const progress =
          typeof r.current_stamps === 'number' && typeof r.stamps_required === 'number'
            ? ` You now have ${r.current_stamps} of ${r.stamps_required} stamps.`
            : '';
        setResult({ ok: true, text: `Your welcome stamp is in.${progress}` });
      } else {
        setResult({ ok: false, text: r.error || 'That code could not be used.' });
      }
    } catch {
      setResult({ ok: false, text: 'We could not reach KB Stylish. Check your connection and try again.' });
    } finally {
      setBusy(false);
    }
  };

  const primary =
    'flex min-h-12 w-full items-center justify-center rounded-[10px] bg-primary px-6 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60';
  const secondary =
    'flex min-h-12 w-full items-center justify-center rounded-[10px] border border-border bg-white px-6 font-semibold text-foreground hover:bg-muted';

  if (signedIn === null) {
    return <div className="h-12 w-full animate-pulse rounded-[10px] bg-muted" aria-hidden="true" />;
  }

  if (!signedIn) {
    return (
      <div className="w-full space-y-3">
        <Link
          href={`/auth/login?mode=register&redirect=${encodeURIComponent(back)}`}
          className={primary}
          data-testid="referral-signup"
        >
          Create my account
        </Link>
        <Link href={`/auth/login?redirect=${encodeURIComponent(back)}`} className={secondary}>
          I already have an account — sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full space-y-3">
      {result?.ok ? (
        <Link href="/profile/rewards" className={primary}>
          See my rewards
        </Link>
      ) : (
        <button type="button" onClick={claim} disabled={busy} aria-busy={busy} className={primary} data-testid="referral-claim">
          {busy ? 'Adding your stamp…' : 'Claim my welcome stamp'}
        </button>
      )}
      {result && (
        <p
          role="status"
          className={
            result.ok
              ? 'rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900'
              : 'rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900'
          }
        >
          {result.text}
        </p>
      )}
    </div>
  );
}
