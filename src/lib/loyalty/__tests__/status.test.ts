import { describeLedgerEntry, mapLoyaltyDetail, usableVouchers, voucherCoversPrice, friendlyLoyaltyError, howToEarn } from '../status';

describe('describeLedgerEntry (item 7)', () => {
  it.each([
    ['booking_completed', 'Stamp for a completed booking'],
    ['voucher_minted', 'Stamp card full: free booking earned'],
    ['referral_welcome', "Welcome stamp for using a friend's code"],
    ['referral_reward', 'Your friend finished their first booking'],
    ['free_booking_redeemed', 'Free booking used'],
    ['redemption_booking_cancelled', 'Free booking given back (the booking was cancelled)'],
  ])('%s', (reason, title) => expect(describeLedgerEntry({ reason }).title).toBe(title));

  it('salon welcome stamp shows the salon code', () => {
    expect(describeLedgerEntry({ reason: 'welcome_stamp:TOKHA', stamps_delta: 1 }).title).toContain('TOKHA');
  });
  it('unknown reasons are made readable, never blank', () => {
    expect(describeLedgerEntry({ reason: 'manual_fix' }).title).toBe('Manual fix');
    expect(describeLedgerEntry({}).title).toBe('Rewards update');
    expect(describeLedgerEntry({ event_type: 'adjustment', reason: 'x', stamps_delta: 1 }).title).toBe('Added by the KB Stylish team');
    expect(describeLedgerEntry({ event_type: 'adjustment', reason: 'x', stamps_delta: -1 }).title).toBe('Removed by the KB Stylish team');
  });
  it('tone follows the sign', () => {
    expect(describeLedgerEntry({ reward_delta: -1 }).tone).toBe('spend');
    expect(describeLedgerEntry({ stamps_delta: 1 }).tone).toBe('gain');
  });
});

describe('mapLoyaltyDetail', () => {
  const raw = {
    is_active: true,
    program_name: 'KB Stylish Rewards',
    stamps_required: 7,
    current_stamps: 3,
    lifetime_stamps: 10,
    reward_max_value_cents: 200000,
    available_rewards: [{ id: 'r1', earned_at: '2026-12-01T00:00:00Z', expires_at: null }],
    recent_history: [{ event_type: 'earn', stamps_delta: 1, reward_delta: 0, reason: 'booking_completed', created_at: '2026-12-02T00:00:00Z' }],
  };
  it('maps the get_my_loyalty_status shape and uses the configured stamp count, not 5', () => {
    const d = mapLoyaltyDetail(raw)!;
    expect(d.stampsRequired).toBe(7);
    expect(d.toGo).toBe(4);
    expect(d.vouchers).toHaveLength(1);
    expect(d.history[0].title).toBe('Stamp for a completed booking');
    expect(d.rewardMaxValueCents).toBe(200000);
  });
  it('returns null for junk (a failed RPC must not look like an empty account)', () => {
    expect(mapLoyaltyDetail(null)).toBeNull();
    expect(mapLoyaltyDetail('x')).toBeNull();
  });
  it('tolerates missing arrays', () => {
    const d = mapLoyaltyDetail({ is_active: false })!;
    expect(d.vouchers).toEqual([]);
    expect(d.history).toEqual([]);
    expect(d.stampsRequired).toBe(5);
    expect(d.isActive).toBe(false);
  });
});

describe('vouchers', () => {
  const now = Date.parse('2026-12-10T00:00:00Z');
  it('drops expired vouchers, keeps open-ended ones', () => {
    const v = [
      { id: 'a', earnedAt: null, expiresAt: null },
      { id: 'b', earnedAt: null, expiresAt: '2026-12-01T00:00:00Z' },
      { id: 'c', earnedAt: null, expiresAt: '2027-01-01T00:00:00Z' },
    ];
    expect(usableVouchers(v, now).map((x) => x.id)).toEqual(['a', 'c']);
  });
  it('cap: Rs 2000 voucher covers 2000 but not 2001', () => {
    expect(voucherCoversPrice(2000, 200000)).toBe(true);
    expect(voucherCoversPrice(2001, 200000)).toBe(false);
    expect(voucherCoversPrice(99999, null)).toBe(true);
  });
});

describe('copy', () => {
  it('error codes become plain sentences; unknown falls back to the RPC text', () => {
    expect(friendlyLoyaltyError({ code: 'NO_REWARD' })).toMatch(/do not have a free booking/);
    expect(friendlyLoyaltyError({ code: 'REWARD_CAP_EXCEEDED', error: 'Covers up to Rs 2000.' })).toBe('Covers up to Rs 2000.');
    expect(friendlyLoyaltyError(null)).toMatch(/try again/);
  });
  it('how-to-earn uses the configured number and never promises product-order stamps', () => {
    const text = JSON.stringify(howToEarn(9));
    expect(text).toContain('9 stamps');
    expect(text).not.toMatch(/order|points/i);
  });
});
