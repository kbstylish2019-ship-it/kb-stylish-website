"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { CheckCircle2, Circle, ArrowRight, X, FileCheck2, Wallet, PackagePlus } from 'lucide-react';
import FocusTrap from 'focus-trap-react';
import { createClient } from '@/lib/supabase/client';

/**
 * VENDOR ONBOARDING POPUP (item 18, rewritten 2 Dec 2026)
 *
 * Shown on /vendor/dashboard to an approved vendor who has not finished setting up.
 * What it tells them: your application and documents are approved -> fill in your shop details ->
 * add payout details -> add your first product.
 *
 * What changed from the first version (Growth Engine phase 3) and why:
 *  - It polled Supabase every 5 seconds forever (3 queries per tick, plus console.log noise) and re-ran on every
 *    window focus. Now: one check on open, one on return to the tab. Nothing else.
 *  - "Dismiss" used sessionStorage, so it came back every new browser session, i.e. every morning. Now the choice is
 *    remembered per vendor on this device (localStorage, wrapped in try/catch because it throws in private mode).
 *  - Done is saved on the server (vendor_profiles.onboarding_complete). A vendor whose three steps are already done
 *    is marked complete silently and never sees the popup (previously they had to find and press "Complete Setup").
 *  - Dark-theme classes (which the light-mode overrides turned into grey-on-grey) replaced by the portal's light cards.
 *  - 390px: bottom sheet that scrolls inside itself, 44px tap targets, no horizontal overflow.
 *
 * Not possible without a migration: remembering "dismissed" on the server (no column for it). Per-device is the
 * honest limit and is stated in DONE.md.
 */

// The business profile (name etc.) is entered on the application form, so every approved vendor already has it and
// /vendor/settings has no profile form: only payout details and the first product are left to do.
type StepKey = 'payout' | 'product';

interface Step {
  key: StepKey;
  title: string;
  description: string;
  cta: string;
  href: string;
  icon: React.ReactNode;
  completed: boolean;
}

const STORAGE_PREFIX = 'kb_vendor_onboarding_dismissed:';

function readDismissed(userId: string): boolean {
  try {
    return window.localStorage.getItem(STORAGE_PREFIX + userId) === '1';
  } catch {
    return false;
  }
}

function writeDismissed(userId: string) {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + userId, '1');
  } catch {
    // Private mode / blocked storage: the popup will simply show again next visit. Acceptable.
  }
}

const BASE_STEPS: Omit<Step, 'completed'>[] = [
  {
    key: 'payout',
    title: 'Add where to send your money',
    description: 'Bank account, eSewa or Khalti. We pay you here once an order is delivered.',
    cta: 'Add payout details',
    href: '/vendor/settings',
    icon: <Wallet className="h-5 w-5" aria-hidden="true" />,
  },
  {
    key: 'product',
    title: 'Add your first product',
    description: 'A name, a photo, a price and how many you have. Then customers can buy it.',
    cta: 'Add a product',
    href: '/vendor/products',
    icon: <PackagePlus className="h-5 w-5" aria-hidden="true" />,
  },
];

export default function OnboardingWizard() {
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [done, setDone] = useState<Record<StepKey, boolean>>({ payout: false, product: false });
  const closeRef = useRef<HTMLButtonElement>(null);
  const finishedRef = useRef(false); // once marked complete in this page view, never re-open
  const dismissedRef = useRef(false); // closed by the vendor in this page view

  const check = useCallback(async () => {
    // dismissedRef covers private mode, where localStorage throws and readDismissed() cannot remember the choice.
    if (finishedRef.current || dismissedRef.current) return;
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setVisible(false); setReady(true); return; }
      setUserId(user.id);

      const { data: profile, error } = await supabase
        .from('vendor_profiles')
        .select('onboarding_complete')
        .eq('user_id', user.id)
        .maybeSingle();

      // A failed lookup is not "onboarding is done" and not "onboarding is needed": stay quiet rather than guess.
      if (error || !profile) { setVisible(false); setReady(true); return; }
      if (profile.onboarding_complete) { finishedRef.current = true; setVisible(false); setReady(true); return; }

      let payoutDone = false;
      try {
        const { data: pm } = await supabase.rpc('get_vendor_payment_methods');
        if (pm?.success && pm?.data) {
          payoutDone = !!(pm.data.bank_account_number || pm.data.esewa_number || pm.data.khalti_number);
        }
      } catch { /* leave as not done */ }

      const { count } = await supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('vendor_id', user.id);

      const next = {
        payout: payoutDone,
        product: (count ?? 0) > 0,
      };
      setDone(next);

      if (next.payout && next.product) {
        // Everything is already in place: record it and never show the popup. Failure to save is harmless; the next
        // visit repeats this.
        finishedRef.current = true;
        setVisible(false);
        await supabase
          .from('vendor_profiles')
          .update({ onboarding_complete: true, onboarding_completed_at: new Date().toISOString() })
          .eq('user_id', user.id);
      } else {
        setVisible(!readDismissed(user.id));
      }
      setReady(true);
    } catch {
      setVisible(false);
      setReady(true);
    }
  }, []);

  useEffect(() => {
    check();
    // When the vendor comes back from Settings/Products in another tab, refresh the ticks. No timers.
    const onVisible = () => { if (!document.hidden) check(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [check]);

  const dismiss = useCallback(() => {
    dismissedRef.current = true;
    if (userId) writeDismissed(userId);
    setVisible(false);
  }, [userId]);

  // Escape closes; page behind does not scroll while the sheet is open.
  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') dismiss(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [visible, dismiss]);

  if (!ready || !visible) return null;

  const steps: Step[] = BASE_STEPS.map(s => ({ ...s, completed: done[s.key] }));
  const doneCount = steps.filter(s => s.completed).length;
  // 4 milestones are shown: approval is already true by the time anyone sees this page.
  const total = steps.length + 1;
  const completedTotal = doneCount + 1;
  const nextIndex = steps.findIndex(s => !s.completed);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onClick={dismiss}
    >
      <FocusTrap focusTrapOptions={{ initialFocus: () => closeRef.current ?? undefined, allowOutsideClick: true, fallbackFocus: 'body' }}>
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vendor-onboarding-title"
          onClick={e => e.stopPropagation()}
          className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-gray-200 bg-white p-4 shadow-2xl sm:rounded-2xl sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="vendor-onboarding-title" className="text-xl font-bold text-gray-900">Welcome to KB Stylish</h2>
              <p className="mt-1 text-sm text-gray-600">
                You are approved. Two small steps and your shop is ready to take orders.
              </p>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={dismiss}
              aria-label="Close. I will do this later"
              className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4">
            <div className="mb-1 flex justify-between text-xs text-gray-600">
              <span>{completedTotal} of {total} done</span>
              <span>{Math.round((completedTotal / total) * 100)}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={completedTotal}>
              <div className="h-full rounded-full bg-[var(--kb-brand-blue)] transition-all" style={{ width: `${(completedTotal / total) * 100}%` }} />
            </div>
          </div>

          <ol className="mt-4 space-y-3">
            {/* Milestone 1 is always done here: you cannot see this page unless approved. */}
            <li className="flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-gray-900">
                  <FileCheck2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  Application and documents approved
                </p>
                <p className="mt-0.5 text-xs text-gray-600">
                  Our team checked your documents. If a document expires or changes, we will ask you for a new one.
                </p>
              </div>
            </li>

            {steps.map((s, i) => {
              const isNext = i === nextIndex;
              return (
                <li
                  key={s.key}
                  className={`rounded-xl border p-3 ${
                    s.completed ? 'border-emerald-200 bg-emerald-50'
                    : isNext ? 'border-[var(--kb-brand-blue)] bg-blue-50'
                    : 'border-gray-200 bg-white'
                  }`}
                >
                  <div className="flex gap-3">
                    {s.completed
                      ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                      : <Circle className="mt-0.5 h-5 w-5 shrink-0 text-gray-400" aria-hidden="true" />}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-gray-900">
                        {s.title}
                        {s.completed && <span className="ml-2 text-xs font-medium text-emerald-700">Done</span>}
                      </p>
                      <p className="mt-0.5 text-xs text-gray-600">{s.description}</p>
                      {!s.completed && (
                        <Link
                          href={s.href}
                          className={`mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-medium ${
                            isNext ? 'bg-[var(--kb-brand-blue)] text-white hover:bg-[var(--kb-brand-blue-dark)]' : 'border border-gray-300 text-gray-800 hover:bg-gray-50'
                          }`}
                        >
                          {s.cta}
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="mt-5 flex flex-col-reverse gap-2 border-t border-gray-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={dismiss}
              className="min-h-11 rounded-lg px-3 text-sm font-medium text-gray-600 hover:bg-gray-100"
            >
              I will do this later
            </button>
          </div>
        </div>
      </FocusTrap>
    </div>
  );
}
