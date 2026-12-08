'use client';

import React from 'react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import type { LoyaltyCardModel } from '@/lib/crm/profile';

/**
 * "Loyalty & QR" card (QA S-06). Stamps and free-booking vouchers come from get_my_loyalty_status(); the QR is the
 * customer's personal friend code (get_my_referral_code(), format KB-XXXXXX): showing it at the salon or sharing
 * it lets a friend claim a welcome stamp, and the owner earns a stamp when that friend completes a paid booking.
 * The QR encodes the code text itself (the app's "enter a code" field takes the same string).
 * Gold = #C49400 on light surfaces, per the design system.
 */
export default function LoyaltyCard({
  loyalty,
  code,
  hideMoreLink = false,
}: {
  loyalty: LoyaltyCardModel | null;
  code: string | null;
  /** /profile/rewards already is the "more" page. */
  hideMoreLink?: boolean;
}) {
  if (!loyalty && !code) return null;
  const dots = loyalty ? Array.from({ length: loyalty.stampsRequired }, (_, i) => i < loyalty.currentStamps) : [];

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="loyalty-h" data-testid="loyalty-card">
      <div className="flex items-center justify-between gap-2">
        <h2 id="loyalty-h" className="text-lg font-semibold text-[#111827]">
          Loyalty &amp; QR
        </h2>
        {loyalty && (
          <span className="rounded-full bg-[var(--kb-gold)]/20 px-3 py-1 text-sm font-bold text-[#8a6700]">
            {loyalty.currentStamps}/{loyalty.stampsRequired} ★
          </span>
        )}
      </div>

      {loyalty && (
        <div className="mt-3">
          <div className="flex flex-wrap gap-1.5" aria-hidden>
            {dots.map((filled, i) => (
              <span key={i} className={`flex h-8 w-8 items-center justify-center rounded-full border text-sm ${filled ? 'border-[#C49400] bg-[var(--kb-gold)] text-[#5c4300]' : 'border-gray-300 text-gray-300'}`}>
                ★
              </span>
            ))}
          </div>
          <p className="mt-2 text-sm text-[#111827]">
            {loyalty.vouchersAvailable > 0
              ? `You have ${loyalty.vouchersAvailable} free booking${loyalty.vouchersAvailable === 1 ? '' : 's'} waiting. Book a stylist, then tap "Use my free booking" in your cart.`
              : loyalty.toGo > 0
                ? `${loyalty.toGo} more stamp${loyalty.toGo === 1 ? '' : 's'} for a free booking. You earn one stamp for every completed stylist booking.`
                : 'You have collected all your stamps.'}
          </p>
          {!loyalty.isActive && <p className="mt-1 text-xs text-[#6B7280]">The rewards programme is paused right now; your stamps are safe.</p>}
          {!hideMoreLink && (
            <Link href="/profile/rewards" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--kb-brand)] hover:underline" data-testid="rewards-link">
              See my history and how to earn →
            </Link>
          )}
        </div>
      )}

      {code && (
        <div className="mt-4 flex flex-col items-center gap-3 rounded-[10px] bg-[#F5F6F8] p-4 sm:flex-row sm:items-center sm:gap-5">
          <div className="rounded-lg bg-white p-2">
            <QRCodeSVG value={code} size={120} level="M" />
          </div>
          <div className="text-center sm:text-left">
            <p className="text-xs uppercase tracking-wider text-[#6B7280]">Your friend code</p>
            <p className="font-mono text-2xl font-black tracking-widest text-[var(--kb-brand)]" data-testid="friend-code">
              {code}
            </p>
            <p className="mt-1 text-xs text-[#6B7280]">Share it with a friend. When they finish their first paid booking, you both get a stamp.</p>
          </div>
        </div>
      )}
    </section>
  );
}
