import React, { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getUserProfile, type UserProfile } from '@/lib/apiClient';
import { createClient } from '@/lib/supabase/server';
import { profileFromAuthUser } from '@/lib/crm/profile';
import ProfileView from '@/components/profile/ProfileView';
import ProfileExtras from '@/components/profile/ProfileExtras';

// Force dynamic rendering since this page uses cookies for auth
export const dynamic = 'force-dynamic';

/**
 * /profile — "My account".
 *
 * QA S-01 (2 Dec 2026): a customer with no user_profiles row (the signup trigger swallows its own errors) was
 * redirected to "/" every time. Now only a signed-OUT visitor is sent to log in. A signed-in user with no row gets
 * one created by ensure_my_profile_v1() (needs the 20261202120000 migration); if that is not applied yet or fails,
 * the page is built from the sign-in account's own details. A signed-in user is never bounced.
 */
export default async function ProfilePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    redirect('/auth/login?redirect=/profile');
  }

  let profile: UserProfile | null = await getUserProfile();
  if (!profile) {
    try {
      const { data, error } = await supabase.rpc('ensure_my_profile_v1');
      if (!error && data && typeof data === 'object') profile = data as UserProfile;
      else if (error) console.warn('[profile] ensure_my_profile_v1 unavailable, using account details:', error.code, error.message);
    } catch (e) {
      console.warn('[profile] ensure_my_profile_v1 threw, using account details:', e);
    }
  }
  if (!profile) profile = profileFromAuthUser(user);

  return (
    <div className="min-h-screen bg-[#F5F6F8]">
      <div className="border-b border-gray-200 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
          <h1 className="text-2xl font-bold text-[#111827] sm:text-3xl">My account</h1>
          <p className="mt-1 text-sm text-[#6B7280]">Your orders, addresses and rewards in one place.</p>
        </div>
      </div>

      <div className="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6">
        <ProfileView profile={profile} email={user.email ?? null} />
        <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-white" aria-label="Loading your account" />}>
          <ProfileExtras userId={user.id} />
        </Suspense>
      </div>
    </div>
  );
}
