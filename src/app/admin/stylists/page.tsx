import React from "react";
import { redirect } from "next/navigation";
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import DashboardLayout from "@/components/layout/DashboardLayout";
import AdminSidebar from "@/components/admin/AdminSidebar";
import StylistListClient, { type StylistRow } from "@/components/admin/StylistListClient";

export const dynamic = 'force-dynamic';

async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Server Component limitation
          }
        },
      },
    }
  );
}

/**
 * Admin: all stylists, with Deactivate / Reactivate / Delete.
 * Build C (2 Dec 2026): the account menu linked here but only /admin/stylists/onboard existed, so the link was a 404.
 */
export default async function AdminStylistsPage() {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) {
    redirect('/auth/login?redirect=/admin/stylists');
  }

  const { data: isAdmin } = await supabase.rpc('user_has_role', { user_uuid: user.id, role_name: 'admin' });
  if (!isAdmin) {
    redirect('/');
  }

  const { data: stylists, error } = await supabase
    .from('stylist_profiles')
    .select('user_id, display_name, title, is_active, deactivated_at, total_bookings, rating_average')
    .order('is_active', { ascending: false })
    .order('display_name', { ascending: true });

  return (
    <DashboardLayout title="Stylists" sidebar={<AdminSidebar />}>
      <div className="mx-auto max-w-4xl">
        {error || !stylists ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6" role="alert">
            <h2 className="text-lg font-semibold text-red-800">We couldn&apos;t load the stylists</h2>
            <p className="mt-2 text-sm text-red-800">Please refresh the page and try again.</p>
          </div>
        ) : (
          <StylistListClient initial={stylists as StylistRow[]} />
        )}
      </div>
    </DashboardLayout>
  );
}
