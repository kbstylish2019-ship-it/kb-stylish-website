import { createClient } from '@supabase/supabase-js';
import Link from 'next/link';
import { Smartphone } from 'lucide-react';
import Logo from '@/components/brand/Logo';
import { LoyaltyCard, LoyaltyQrCard } from '@/components/loyalty/LoyaltyCard';

/**
 * Public mobile-first landing page behind the salon QR posters:
 * https://www.kbstylish.com.np/join/JADIBUTI
 * Tries to open the app via deep link; otherwise shows install steps + the human code.
 * kb_branches is public-read, so a plain anon client works (no cookies needed).
 *
 * 2 Dec 2026: restyled with the loyalty card (gold accent, big number, progress bar). The old install step said
 * "coming soon to Play Store & App Store" - the Android app has been live since 1.0.2 and iOS is not planned, so it
 * now links to Google Play (DESIGN-SYSTEM.md: no "coming soon" in anything a user sees).
 */

export const metadata = {
  title: 'Claim your free stamp | KB Stylish',
};

const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.kbstylish.mobile';

export default async function JoinLandingPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code: rawCode } = await params;
  const code = decodeURIComponent(rawCode || '').toUpperCase();

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const { data: branch } = await supabase
    .from('kb_branches')
    .select('name, referral_code')
    .ilike('referral_code', code)
    .eq('is_active', true)
    .maybeSingle();

  const branchLabel = branch?.name?.replace('KB Stylish_', 'KB Stylish ');
  const deepLink = `kbstylish://join/${code}`;

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-104px)] max-w-md flex-col items-center px-4 py-8 text-center">
      <Logo tone="light" height={40} priority />
      <p className="mt-5 text-sm font-bold uppercase tracking-widest text-gold-dark">KB Stylish Rewards</p>
      {branch ? (
        <>
          <h1 className="mt-2 text-3xl font-extrabold text-foreground">Welcome from {branchLabel}!</h1>
          <p className="mt-3 text-muted-foreground">
            Your <b className="text-foreground">first loyalty stamp is free</b>. Collect 5 stamps and your next booking is
            completely free.
          </p>

          <LoyaltyCard
            className="mt-6 w-full text-left"
            value={1}
            goal={5}
            unit="stamps"
            tierName="First stamp free"
            rewardText="Show your QR at the salon after each visit to collect a stamp."
          />

          {/* Desktop visitors: scan to carry this page over to a phone (the QR sits in a white card with the KB mark). */}
          <LoyaltyQrCard
            className="mt-6 hidden md:block"
            value={`https://www.kbstylish.com.np/join/${encodeURIComponent(code)}`}
            helperText="Scan to open this on your phone"
          />

          <div className="mt-6 w-full space-y-3">
            <a
              href={deepLink}
              className="flex min-h-12 w-full items-center justify-center rounded-[10px] bg-primary px-6 font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              data-testid="open-app-link"
            >
              I have the app — claim my stamp
            </a>
            <div className="rounded-2xl border border-border bg-white p-5 text-left shadow-sm">
              <p className="text-sm font-semibold text-foreground">New here? 3 quick steps:</p>
              <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
                <li>
                  Install the KB Stylish app from{' '}
                  <a href={PLAY_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 font-semibold text-brand-blue hover:underline">
                    <Smartphone className="h-4 w-4" /> Google Play
                  </a>{' '}
                  (Android)
                </li>
                <li>Create your account</li>
                <li>
                  In <b className="text-foreground">Profile → Rewards</b>, enter salon code:
                </li>
              </ol>
              <p className="mt-3 text-center text-3xl font-black tracking-widest text-primary">{code}</p>
            </div>
          </div>
        </>
      ) : (
        <>
          <h1 className="mt-2 text-2xl font-extrabold text-foreground">Hmm, that code isn&apos;t right</h1>
          <p className="mt-3 text-muted-foreground">
            We couldn&apos;t find a salon for the code <b className="text-foreground">{code || '—'}</b>. Please check the
            poster, or ask our staff for help.
          </p>
        </>
      )}
      <Link href="/" className="mt-10 inline-flex min-h-11 items-center text-sm text-muted-foreground underline">
        kbstylish.com.np
      </Link>
    </main>
  );
}
