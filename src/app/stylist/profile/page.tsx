import React from "react";
import { redirect } from "next/navigation";
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import DashboardLayout from "@/components/layout/DashboardLayout";
import StylistSidebar from "@/components/stylist/StylistSidebar";
import StylistProfileForm from "@/components/stylist/StylistProfileForm";
import Link from "next/link";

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

  // Build C (2 Dec 2026): a vendor / admin / customer who opens this page used to be bounced to "/?error=unauthorized"
  // (or, if they got through, saw "We couldn't find your stylist profile"). Explain plainly and link to their own home.
  if (!isStylist && !roleError) {
    const [{ data: isAdmin }, { data: isVendor }] = await Promise.all([
      supabase.rpc('user_has_role', { user_uuid: user.id, role_name: 'admin' }),
      supabase.rpc('user_has_role', { user_uuid: user.id, role_name: 'vendor' }),
    ]);
    const links: { href: string; label: string }[] = [];
    if (isAdmin) links.push({ href: '/admin/dashboard', label: 'Go to the admin dashboard' });
    if (isVendor) links.push({ href: '/vendor/dashboard', label: 'Go to your vendor dashboard' });
    links.push({ href: '/', label: 'Go to the home page' });
    return (
      <main className="mx-auto max-w-xl px-4 py-10">
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-semibold text-gray-900">This page is for stylists</h1>
          <p className="mt-2 text-gray-600">
            Your account is not a stylist account, so there is no stylist profile to show here.
            If you should be a stylist, please ask your salon manager or the KB Stylish team to set you up.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            {links.map((l, i) => (
              <Link
                key={l.href}
                href={l.href}
                className={`flex min-h-11 items-center justify-center rounded-lg px-4 py-2 text-sm font-medium ${
                  i === 0 ? 'bg-blue-600 text-white hover:bg-blue-700' : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      </main>
    );
  }
  if (roleError) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4" role="alert">
          <p className="font-medium text-amber-900">We couldn&apos;t load this page.</p>
          <p className="mt-1 text-sm text-amber-800">Please refresh and try again.</p>
        </div>
      </main>
    );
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
            <p className="font-medium text-amber-900">Your stylist profile is not set up yet.</p>
            <p className="mt-1 text-sm text-amber-800">
              {spError ? 'Please refresh the page. ' : ''}Please tell your salon manager. They can finish setting it up for you.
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
