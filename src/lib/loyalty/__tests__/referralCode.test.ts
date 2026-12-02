import { looksLikeReferralCode, inviterFirstName } from '../referralCode';

describe('looksLikeReferralCode (QA W-08)', () => {
  it('accepts the KB-XXXXXX friend code shown on /profile', () => {
    expect(looksLikeReferralCode('KB-AC9575')).toBe(true);
    expect(looksLikeReferralCode('kb-ac9575')).toBe(true);
  });
  it('rejects salon poster codes and junk', () => {
    expect(looksLikeReferralCode('JADIBUTI')).toBe(false);
    expect(looksLikeReferralCode('KB-AC957')).toBe(false);
    expect(looksLikeReferralCode('KB-ZZZZZZ')).toBe(false);
    expect(looksLikeReferralCode('')).toBe(false);
  });
});

describe('inviterFirstName', () => {
  it('shows only the first name', () => {
    expect(inviterFirstName('sita sharma')).toBe('Sita');
  });
  it('hides emails, usernames and blanks', () => {
    expect(inviterFirstName('sita@example.com')).toBeNull();
    expect(inviterFirstName('user_3f2a')).toBeNull();
    expect(inviterFirstName(null)).toBeNull();
    expect(inviterFirstName('   ')).toBeNull();
  });
});
