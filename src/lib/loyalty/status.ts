/**
 * Customer-facing loyalty model (item 7, 2 Dec 2026). Pure, so it is unit-tested.
 *
 * How the programme really works (read from supabase/migrations/2026070509*_loyalty_*, 2026070520*_loyalty_*):
 *   - You earn STAMPS, not points. One stamp when a stylist booking is marked completed AND was paid
 *     (payment_intents.status = 'succeeded'; cash-at-salon intents are created as succeeded). Product orders do not earn.
 *   - A welcome stamp comes from a salon poster code or a friend's KB- code (once per account). A friend who invited you
 *     earns a stamp when you finish your first paid booking.
 *   - At `stamps_required` (admin-configurable, default 5) a free-booking voucher is minted. Using it confirms a
 *     reserved booking for free (redeem_loyalty_reward). Cancelling that booking gives the voucher back.
 * UI copy must not promise anything outside this list.
 */

export interface LoyaltyVoucher {
  id: string;
  earnedAt: string | null;
  expiresAt: string | null;
}

export interface LoyaltyHistoryRow {
  key: string;
  when: string | null;
  title: string;
  stampsDelta: number;
  rewardDelta: number;
  tone: 'gain' | 'spend' | 'neutral';
}

export interface LoyaltyDetail {
  isActive: boolean;
  programName: string;
  stampsRequired: number;
  currentStamps: number;
  lifetimeStamps: number;
  toGo: number;
  /** Highest booking price (in cents) a free-booking voucher covers; null = no cap. */
  rewardMaxValueCents: number | null;
  vouchers: LoyaltyVoucher[];
  history: LoyaltyHistoryRow[];
}

const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);

/** Plain-words label for one ledger row. Unknown reasons are made readable rather than hidden. */
export function describeLedgerEntry(row: { event_type?: unknown; reason?: unknown; stamps_delta?: unknown; reward_delta?: unknown }): {
  title: string;
  tone: LoyaltyHistoryRow['tone'];
} {
  const reason = typeof row.reason === 'string' ? row.reason : '';
  const stamps = num(row.stamps_delta);
  const rewards = num(row.reward_delta);
  const tone: LoyaltyHistoryRow['tone'] = rewards < 0 || stamps < 0 ? 'spend' : stamps > 0 || rewards > 0 ? 'gain' : 'neutral';

  if (reason.startsWith('welcome_stamp:')) {
    return { title: `Welcome stamp (salon code ${reason.slice('welcome_stamp:'.length)})`, tone };
  }
  switch (reason) {
    case 'booking_completed':
      return { title: 'Stamp for a completed booking', tone };
    case 'voucher_minted':
      return { title: 'Stamp card full: free booking earned', tone };
    case 'referral_welcome':
      return { title: "Welcome stamp for using a friend's code", tone };
    case 'referral_reward':
      return { title: 'Your friend finished their first booking', tone };
    case 'free_booking_redeemed':
      return { title: 'Free booking used', tone };
    case 'redemption_booking_cancelled':
      return { title: 'Free booking given back (the booking was cancelled)', tone };
  }
  if (row.event_type === 'adjustment') {
    return { title: stamps < 0 || rewards < 0 ? 'Removed by the KB Stylish team' : 'Added by the KB Stylish team', tone };
  }
  if (row.event_type === 'reversal') return { title: 'Stamp taken back', tone };
  const readable = reason.replace(/[_:]+/g, ' ').trim();
  return { title: readable ? readable.charAt(0).toUpperCase() + readable.slice(1) : 'Rewards update', tone };
}

export function mapLoyaltyDetail(raw: unknown): LoyaltyDetail | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const required = Math.max(1, num(r.stamps_required, 5));
  const current = Math.max(0, num(r.current_stamps));

  const vouchers: LoyaltyVoucher[] = Array.isArray(r.available_rewards)
    ? r.available_rewards
        .filter((v): v is Record<string, unknown> => typeof v === 'object' && v !== null)
        .map((v) => ({ id: String(v.id ?? ''), earnedAt: str(v.earned_at), expiresAt: str(v.expires_at) }))
    : [];

  const history: LoyaltyHistoryRow[] = Array.isArray(r.recent_history)
    ? r.recent_history
        .filter((h): h is Record<string, unknown> => typeof h === 'object' && h !== null)
        .map((h, i) => {
          const d = describeLedgerEntry(h);
          return {
            key: `${str(h.created_at) ?? 'x'}-${i}`,
            when: str(h.created_at),
            title: d.title,
            stampsDelta: num(h.stamps_delta),
            rewardDelta: num(h.reward_delta),
            tone: d.tone,
          };
        })
    : [];

  return {
    isActive: r.is_active === true,
    programName: str(r.program_name) ?? 'KB Stylish Rewards',
    stampsRequired: required,
    currentStamps: current,
    lifetimeStamps: Math.max(0, num(r.lifetime_stamps)),
    toGo: Math.max(0, required - current),
    rewardMaxValueCents: typeof r.reward_max_value_cents === 'number' ? r.reward_max_value_cents : null,
    vouchers,
    history,
  };
}

/** Vouchers that can be spent right now (the DB ignores expired ones, so the button must not offer them). */
export function usableVouchers(vouchers: LoyaltyVoucher[], now: number = Date.now()): LoyaltyVoucher[] {
  return vouchers.filter((v) => {
    if (!v.expiresAt) return true;
    const t = Date.parse(v.expiresAt);
    return !Number.isFinite(t) || t > now;
  });
}

/** Can a voucher pay for a booking of this price (rupees)? */
export function voucherCoversPrice(priceRupees: number, rewardMaxValueCents: number | null): boolean {
  return rewardMaxValueCents == null || Math.round(priceRupees * 100) <= rewardMaxValueCents;
}

export function howToEarn(stampsRequired: number): Array<{ title: string; body: string }> {
  return [
    {
      title: 'Book a stylist',
      body: 'Every booking you complete and pay for earns 1 stamp. Pay at the salon after your service.',
    },
    {
      title: `Collect ${stampsRequired} stamps`,
      body: `When your card has ${stampsRequired} stamps, your next stylist booking is free.`,
    },
    {
      title: 'Start with a free stamp',
      body: "Scan the QR at a KB Stylish salon, or enter a friend's code, for a welcome stamp. You can do this once.",
    },
    {
      title: 'Invite a friend',
      body: 'Share your friend code. When they finish their first paid booking, you both get a stamp.',
    },
  ];
}

export interface RpcResultLike {
  success?: boolean;
  code?: string;
  error?: string;
  [k: string]: unknown;
}

/** One calm sentence for a failed redeem/claim; the RPC's own text is used when we have no better one. */
export function friendlyLoyaltyError(r: RpcResultLike | null | undefined): string {
  switch (r?.code) {
    case 'NO_REWARD':
      return 'You do not have a free booking to use right now.';
    case 'RESERVATION_INVALID':
      return 'This appointment slot is no longer held for you. Please pick the time again.';
    case 'PROGRAM_INACTIVE':
      return 'The rewards programme is paused right now. Your stamps are safe.';
    case 'ALREADY_CLAIMED':
      return 'You have already received your welcome stamp.';
    case 'DEVICE_ALREADY_USED':
      return 'A welcome stamp has already been claimed on this phone.';
    case 'INVALID_CODE':
      return 'That code was not recognised. Check it and try again.';
    default:
      return r?.error || 'Something went wrong. Please try again.';
  }
}
