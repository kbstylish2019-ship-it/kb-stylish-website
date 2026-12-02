import React from "react";
import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import AdminSidebar from "@/components/admin/AdminSidebar";
import { fetchAdminVendorsList } from "@/lib/apiClient";
import VendorsPageClient from "@/components/admin/VendorsPageClient";

const isTest = process.env.NODE_ENV === "test";

let DashboardLayout: React.ComponentType<any>;

if (isTest) {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  DashboardLayout = require("@/components/layout/DashboardLayout").default;
} else {
  DashboardLayout = dynamic(() => import("@/components/layout/DashboardLayout"));
}

// Sidebar moved to shared component: @/components/admin/AdminSidebar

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
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Ignore - Server Component limitation
          }
        },
      },
    }
  );
}

export default async function AdminVendorsPage() {
  // 1. Verify authentication
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  
  if (userError || !user) {
    redirect('/auth/login?redirect=/admin/vendors');
  }
  
  // 2. Verify admin role — from the database (user_metadata is editable by the user themselves)
  const { data: isAdmin, error: roleError } = await supabase.rpc('user_has_role', { user_uuid: user.id, role_name: 'admin' });
  if (roleError || !isAdmin) {
    redirect('/'); // Non-admins redirected to home
  }

  // 3. Fetch vendors. Item 17 (2 Dec 2026): this used to load only the first 20 and the page then searched, filtered
  // and counted "Pending" inside those 20 — an application #21 was invisible. Now the waiting applications are
  // fetched on their own (so they can never be pushed out by older vendors) and merged in front of the first 100.
  const [allData, pendingData] = await Promise.all([
    fetchAdminVendorsList({ page: 1, per_page: 100 }),
    fetchAdminVendorsList({ page: 1, per_page: 100, status_filter: 'pending' }),
  ]);
  const vendorsData = allData
    ? {
        ...allData,
        vendors: [
          ...(pendingData?.vendors ?? []),
          ...allData.vendors.filter((v) => !(pendingData?.vendors ?? []).some((p) => p.user_id === v.user_id)),
        ],
      }
    : null;
  const pendingTotal = pendingData ? pendingData.total : null;

  // 4. Handle error state
  if (!vendorsData) {
    return (
      <DashboardLayout title="Vendors" sidebar={<AdminSidebar />}>
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
          <h2 className="text-lg font-semibold text-red-700">Failed to Load Vendors</h2>
          <p className="mt-2 text-sm text-red-600">
            Unable to fetch vendor list. Please refresh the page or try again later.
          </p>
        </div>
      </DashboardLayout>
    );
  }
  
  // 5. Render with client component for interactivity
  return (
    <DashboardLayout title="Vendors" sidebar={<AdminSidebar />}>
      <VendorsPageClient initialData={vendorsData} pendingTotal={pendingTotal} />
    </DashboardLayout>
  );
}
