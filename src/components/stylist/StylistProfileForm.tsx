'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { createClient } from '@/lib/supabase/client';
import AvatarUpload from '@/components/upload/AvatarUpload';
import { LIMITS, parseSpecialties, validateStylistProfile } from '@/lib/crm/stylistProfile';

export interface StylistProfileData {
  userId: string;
  displayName: string;
  title: string | null;
  bio: string | null;
  yearsExperience: number | null;
  specialties: string[];
  avatarUrl: string | null;
}

const field =
  'min-h-12 w-full rounded-[10px] border border-gray-300 bg-white px-3 text-base text-[#111827] placeholder:text-gray-400 focus:border-[var(--kb-brand-blue)] focus:outline-none focus:ring-2 focus:ring-[var(--kb-brand-blue)]/30';

/**
 * Stylist "My profile" form (QA S-07). Writes the stylist's own row in stylist_profiles under the existing RLS
 * policy "Stylists can update own profile"; the photo uses the same avatar upload as the customer profile
 * (user_profiles.avatar_url, which is what customers see on the booking page).
 * Written for a non-technical stylist: big fields, plain labels, one big Save button, errors under the field.
 */
export default function StylistProfileForm({ data }: { data: StylistProfileData }) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(data.displayName);
  const [title, setTitle] = useState(data.title ?? '');
  const [bio, setBio] = useState(data.bio ?? '');
  const [years, setYears] = useState(data.yearsExperience === null ? '' : String(data.yearsExperience));
  const [specialtiesText, setSpecialtiesText] = useState(data.specialties.join(', '));
  const [avatar, setAvatar] = useState(data.avatarUrl);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateStylistProfile({ displayName, title, bio, yearsExperience: years, specialties: parseSpecialties(specialtiesText) });
    if (!result.ok) {
      setErrors(result.errors as Record<string, string>);
      toast.error('Please fix the highlighted boxes.');
      return;
    }
    setErrors({});
    setBusy(true);
    const { data: rows, error } = await createClient().from('stylist_profiles').update(result.patch).eq('user_id', data.userId).select('user_id');
    setBusy(false);
    if (error || !rows || rows.length === 0) {
      // 0 rows = the update was silently filtered out by RLS; that is a failure, not a save.
      toast.error("We couldn't save your profile. Please try again.");
      return;
    }
    toast.success('Your profile is saved');
    router.refresh();
  };

  const err = (k: string) => (errors[k] ? <p className="mt-1 text-sm text-[#E53935]">{errors[k]}</p> : null);

  return (
    <form onSubmit={save} className="space-y-6" noValidate data-testid="stylist-profile-form">
      <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold text-gray-900">Your photo</h2>
        <p className="mb-3 text-sm text-gray-600">Customers see this when they choose a stylist.</p>
        <AvatarUpload currentAvatarUrl={avatar} onUploadSuccess={setAvatar} />
      </section>

      <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold text-gray-900">About you</h2>

        <label className="block">
          <span className="text-sm font-medium text-gray-800">Your name</span>
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={LIMITS.name[1]} className={field} autoComplete="name" />
          {err('displayName')}
        </label>

        <label className="block">
          <span className="text-sm font-medium text-gray-800">Your job title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={LIMITS.title} placeholder="e.g. Senior hair stylist" className={field} />
          {err('title')}
        </label>

        <label className="block">
          <span className="text-sm font-medium text-gray-800">A few words about you</span>
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={5} maxLength={LIMITS.bio} placeholder="e.g. I love bridal makeup and have worked in Kathmandu for 8 years." className={`${field} py-2`} />
          <span className="text-xs text-gray-500">{bio.length}/{LIMITS.bio}</span>
          {err('bio')}
        </label>

        <label className="block">
          <span className="text-sm font-medium text-gray-800">Years of experience</span>
          <input value={years} onChange={(e) => setYears(e.target.value)} inputMode="numeric" placeholder="e.g. 8" className={`${field} sm:max-w-[160px]`} />
          {err('yearsExperience')}
        </label>

        <label className="block">
          <span className="text-sm font-medium text-gray-800">What are you best at?</span>
          <input value={specialtiesText} onChange={(e) => setSpecialtiesText(e.target.value)} placeholder="e.g. Haircut, Hair colour, Bridal makeup" className={field} />
          <span className="text-xs text-gray-500">Separate with commas. Up to {LIMITS.specialties}.</span>
          {err('specialties')}
        </label>
      </section>

      <button type="submit" disabled={busy} className="min-h-14 w-full rounded-[10px] bg-[var(--kb-brand)] px-6 text-lg font-semibold text-white hover:bg-[var(--kb-brand-deep)] disabled:opacity-60 sm:w-auto" data-testid="profile-save">
        {busy ? 'Saving…' : 'Save my profile'}
      </button>
    </form>
  );
}
