import React from "react";
import { redirect } from "next/navigation";
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import DashboardLayout from "@/components/layout/DashboardLayout";
import StylistSidebar from "@/components/stylist/StylistSidebar";
import StylistProfileForm from "@/components/stylist/StylistProfileForm";

export const dynamic = 'force-dynamic';

/**
 * Stylist Profile Page (Server Component)
 *
 * QA S-07 (2 Dec 2026): this was a "coming soon" placeholder. Now a real form: photo, name, title, bio, years of
 * experience and specialties, saved to the stylist's own stylist_profiles row.
 */
async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Server Component - can't set cookies
          }
        },
      },
    }
  );
}

export default async function StylistProfilePage() {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect('/auth/login?redirect=/stylist/profile');
  }

  // Verify stylist role
  const { data: isStylist, error: roleError } = await supabase
    .rpc('user_has_role', {
      user_uuid: user.id,
      role_name: 'stylist'
    });

  if (roleError || !isStylist) {
    redirect('/?error=unauthorized');
  }

  const [{ data: sp, error: spError }, { data: up }] = await Promise.all([
    supabase.from('stylist_profiles').select('display_name, title, bio, years_experience, specialties').eq('user_id', user.id).maybeSingle(),
    supabase.from('user_profiles').select('avatar_url').eq('id', user.id).maybeSingle(),
  ]);

  return (
    <DashboardLayout sidebar={<StylistSidebar />}>
      <div className="p-2 sm:p-6">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">My profile</h1>
          <p className="mt-1 text-gray-600">This is what customers see when they book you.</p>
        </div>

        {spError || !sp ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4" role="alert">
            <p className="font-medium text-amber-900">We couldn&apos;t find your stylist profile.</p>
            <p className="mt-1 text-sm text-amber-800">
              {spError ? 'Please refresh the page. ' : ''}If this keeps happening, ask the KB Stylish team to check that your stylist account is set up.
            </p>
          </div>
        ) : (
          <StylistProfileForm
            data={{
              userId: user.id,
              displayName: sp.display_name ?? '',
              title: sp.title ?? null,
              bio: sp.bio ?? null,
              yearsExperience: typeof sp.years_experience === 'number' ? sp.years_experience : null,
              specialties: Array.isArray(sp.specialties) ? sp.specialties.filter((s: unknown): s is string => typeof s === 'string') : [],
              avatarUrl: up?.avatar_url ?? null,
            }}
          />
        )}
      </div>
    </DashboardLayout>
  );
}
