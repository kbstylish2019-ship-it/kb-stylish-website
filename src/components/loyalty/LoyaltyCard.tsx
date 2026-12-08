"use client";

import { QRCodeSVG } from "qrcode.react";
import { Crown, Sparkles } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

/**
 * Customer-side loyalty visuals (2 Dec 2026): gold accent, big number, tier progress bar, and the QR in a white card
 * with the brand mark in the middle plus "Show this at the salon" helper text.
 *
 * KB Stylish's programme today is a stamp card (5 stamps -> next booking free; the first stamp is free when joining
 * via a salon poster). `unit` therefore defaults to "stamps"; pass "points" when a points balance exists.
 */

interface LoyaltyCardProps {
  /** Big number shown (stamps or points collected). */
  value: number;
  /** Amount needed for the next reward (e.g. 5 stamps). */
  goal: number;
  unit?: string;
  /** Tier / programme name shown in the gold chip. */
  tierName?: string;
  /** Short line under the progress bar, e.g. "Collect 5 stamps and your next booking is free". */
  rewardText?: string;
  className?: string;
}

export function LoyaltyCard({ value, goal, unit = "stamps", tierName = "KB Rewards", rewardText, className }: LoyaltyCardProps) {
  const safeGoal = Math.max(1, goal);
  const pct = Math.min(100, Math.round((value / safeGoal) * 100));
  const remaining = Math.max(0, safeGoal - value);

  return (
    <section
      aria-label="Loyalty card"
      className={cn(
        "relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-[#123a7a] to-[var(--kb-brand)] p-5 text-white shadow-lg",
        className
      )}
    >
      {/* soft gold glow, decorative */}
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gold/25 blur-2xl" />

      <div className="relative flex items-start justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-gold px-3 py-1 text-xs font-bold text-[#2b2200]">
          <Crown className="h-3.5 w-3.5" aria-hidden="true" />
          {tierName}
        </span>
        <Sparkles className="h-5 w-5 text-gold" aria-hidden="true" />
      </div>

      <div className="relative mt-4 flex items-end gap-2">
        <span className="text-6xl font-extrabold leading-none tabular-nums text-gold">{value}</span>
        <span className="pb-1 text-base font-medium text-white/80">
          / {safeGoal} {unit}
        </span>
      </div>

      <div className="relative mt-4">
        <Progress
          value={pct}
          aria-label={`${value} of ${safeGoal} ${unit}`}
          className="h-3 bg-white/20"
          indicatorClassName="bg-gradient-to-r from-gold-dark to-gold"
        />
        <p className="mt-2 text-sm text-white/85">
          {remaining > 0
            ? `${remaining} more ${remaining === 1 ? unit.replace(/s$/, "") : unit} to your next reward`
            : "Reward unlocked - ask the salon to redeem it"}
        </p>
        {rewardText && <p className="mt-1 text-xs text-white/65">{rewardText}</p>}
      </div>
    </section>
  );
}

interface LoyaltyQrCardProps {
  /** What the QR encodes (the customer's code / join link). */
  value: string;
  /** Human-readable code printed under the QR. */
  code?: string;
  helperText?: string;
  className?: string;
  size?: number;
}

/** The QR sits in a plain white card (scanners need the quiet zone) with the KB mark in the centre. */
export function LoyaltyQrCard({ value, code, helperText = "Show this at the salon", className, size = 176 }: LoyaltyQrCardProps) {
  return (
    <figure className={cn("mx-auto w-fit rounded-2xl border border-border bg-white p-4 text-center shadow-sm", className)}>
      <QRCodeSVG
        value={value}
        size={size}
        level="H"
        marginSize={2}
        bgColor="#FFFFFF"
        fgColor="#0B2A5B"
        imageSettings={{ src: "/brand/kb-mark.png", height: Math.round(size * 0.22), width: Math.round(size * 0.22), excavate: true }}
        role="img"
        aria-label="Your KB Stylish QR code"
      />
      {code && <p className="mt-2 text-2xl font-black tracking-widest text-primary">{code}</p>}
      <figcaption className="mt-1 text-sm font-medium text-gold-dark">{helperText}</figcaption>
    </figure>
  );
}
