import { baseBranchCode, pickBranchCode } from '../branchCode';

// W-AD3 (2 Dec 2026): the rule must match the July 2026 backfill migration
// (upper(regexp_replace(split_part(name,'_',2),'[^a-zA-Z0-9]','','g'))) for names it handled, and must not return
// an empty code for the names it skipped (QA saw 9+ salons with no code).
describe('branch referral code', () => {
  it('matches the migration rule for "KB Stylish_<Place>" names', () => {
    expect(baseBranchCode('KB Stylish_Srijana Nagar')).toBe('SRIJANANAGAR');
    expect(baseBranchCode('KB Stylish_Tokha')).toBe('TOKHA');
  });
  it('handles names the migration skipped (no underscore)', () => {
    expect(baseBranchCode('KB Stylish Kharibot')).toBe('KHARIBOT');
    expect(baseBranchCode('Boudha Nayabasti')).toBe('BOUDHANAYABASTI');
  });
  it('is unique case-insensitively, with a numeric suffix', () => {
    expect(pickBranchCode('KB Stylish_Tokha', ['tokha', null, 'BOUDHA'])).toBe('TOKHA2');
    expect(pickBranchCode('KB Stylish_Tokha', ['TOKHA', 'TOKHA2'])).toBe('TOKHA3');
    expect(pickBranchCode('KB Stylish_Tokha', [])).toBe('TOKHA');
  });
  it('refuses to make an empty code', () => {
    expect(pickBranchCode('KB Stylish_', [])).toBeNull();
    expect(pickBranchCode('KB Stylish_---', [])).toBeNull();
  });
});
