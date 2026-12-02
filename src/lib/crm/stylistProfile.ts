/**
 * Stylist profile form rules (QA S-07, 2 Dec 2026). Pure + tested; the form and the tests share them.
 * Writable columns are deliberately limited to the five a stylist should control — display_name, title, bio,
 * years_experience, specialties. (The table's RLS lets a stylist update ANY column of their own row, including
 * is_active / is_featured / branch_id; this UI never sends those, and CRM-REPORT lists the policy as a finding.)
 */

export interface StylistProfileInput {
  displayName: string;
  title: string;
  bio: string;
  yearsExperience: string; // raw text from the number box so "" is distinguishable from 0
  specialties: string[];
}

export interface StylistProfilePatch {
  display_name: string;
  title: string | null;
  bio: string | null;
  years_experience: number | null;
  specialties: string[];
}

export const LIMITS = { name: [2, 60], title: 60, bio: 600, years: 60, specialties: 10, specialtyLen: 40 } as const;

/** "hair colour, Bridal ,bridal" -> ["hair colour","Bridal"] (case-insensitive de-dupe, order kept, capped). */
export function parseSpecialties(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/[,\n]/)) {
    const t = raw.trim().replace(/\s+/g, ' ').slice(0, LIMITS.specialtyLen);
    const k = t.toLowerCase();
    if (!t || seen.has(k)) continue;
    seen.add(k);
    out.push(t);
  }
  return out.slice(0, LIMITS.specialties);
}

export function validateStylistProfile(i: StylistProfileInput): { ok: true; patch: StylistProfilePatch } | { ok: false; errors: Partial<Record<keyof StylistProfileInput, string>> } {
  const errors: Partial<Record<keyof StylistProfileInput, string>> = {};
  const name = i.displayName.trim();
  if (name.length < LIMITS.name[0] || name.length > LIMITS.name[1]) errors.displayName = `Your name should be ${LIMITS.name[0]} to ${LIMITS.name[1]} letters.`;
  if (i.title.trim().length > LIMITS.title) errors.title = `Keep your title under ${LIMITS.title} letters (for example "Senior hair stylist").`;
  if (i.bio.trim().length > LIMITS.bio) errors.bio = `Please keep this under ${LIMITS.bio} letters.`;

  let years: number | null = null;
  const yTxt = i.yearsExperience.trim();
  if (yTxt !== '') {
    const n = Number(yTxt);
    if (!Number.isInteger(n) || n < 0 || n > LIMITS.years) errors.yearsExperience = `Enter a whole number from 0 to ${LIMITS.years}.`;
    else years = n;
  }
  if (i.specialties.length > LIMITS.specialties) errors.specialties = `Choose up to ${LIMITS.specialties} specialties.`;

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    patch: {
      display_name: name,
      title: i.title.trim() || null,
      bio: i.bio.trim() || null,
      years_experience: years,
      specialties: i.specialties.map((s) => s.trim()).filter(Boolean),
    },
  };
}
