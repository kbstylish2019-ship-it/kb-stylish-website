import { parseSpecialties, validateStylistProfile, type StylistProfileInput } from '../stylistProfile';

const base: StylistProfileInput = { displayName: 'Sunita Rai', title: 'Senior stylist', bio: 'Ten years of bridal work.', yearsExperience: '10', specialties: ['Bridal'] };

describe('parseSpecialties', () => {
  it('splits on commas/newlines, trims, de-duplicates ignoring case, keeps order', () => {
    expect(parseSpecialties('Hair colour, Bridal ,bridal\nFacial,, ')).toEqual(['Hair colour', 'Bridal', 'Facial']);
  });
  it('caps the count and the length of each item', () => {
    expect(parseSpecialties(Array.from({ length: 15 }, (_, i) => `s${i}`).join(','))).toHaveLength(10);
    expect(parseSpecialties('x'.repeat(100))[0]).toHaveLength(40);
  });
});

describe('validateStylistProfile', () => {
  it('accepts a good profile and builds the exact column patch (and nothing else)', () => {
    const r = validateStylistProfile(base);
    expect(r).toEqual({ ok: true, patch: { display_name: 'Sunita Rai', title: 'Senior stylist', bio: 'Ten years of bridal work.', years_experience: 10, specialties: ['Bridal'] } });
    if (r.ok) expect(Object.keys(r.patch).sort()).toEqual(['bio', 'display_name', 'specialties', 'title', 'years_experience']);
  });
  it('turns empty optional fields into null, not empty strings', () => {
    const r = validateStylistProfile({ ...base, title: ' ', bio: '', yearsExperience: '' });
    expect(r).toMatchObject({ ok: true, patch: { title: null, bio: null, years_experience: null } });
  });
  it('rejects bad names, years and over-long text with plain messages', () => {
    const r = validateStylistProfile({ ...base, displayName: 'A', yearsExperience: '-3', bio: 'x'.repeat(601) });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.displayName).toMatch(/name/i);
      expect(r.errors.yearsExperience).toMatch(/whole number/i);
      expect(r.errors.bio).toMatch(/600/);
    }
    expect(validateStylistProfile({ ...base, yearsExperience: '2.5' }).ok).toBe(false);
    expect(validateStylistProfile({ ...base, yearsExperience: '0' }).ok).toBe(true); // 0 years is valid, not "missing"
    expect(validateStylistProfile({ ...base, yearsExperience: '61' }).ok).toBe(false);
  });
});
