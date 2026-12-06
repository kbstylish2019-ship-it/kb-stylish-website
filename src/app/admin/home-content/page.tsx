import React from "react";
import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import AdminSidebar from "@/components/admin/AdminSidebar";
import HomeContentAdmin from "@/components/admin/HomeContentAdmin";
import { createClient } from "@/lib/supabase/server";
import { BANNER_COLUMNS, POPUP_COLUMNS, type HomeBannerRow, type HomePopupRow } from "@/lib/homeContent";

const isTest = process.env.NODE_ENV === "test";
let DashboardLayout: React.ComponentType<any>;
if (isTest) {
  DashboardLayout = require("@/components/layout/DashboardLayout").default;
} else {
  DashboardLayout = dynamic(() => import("@/components/layout/DashboardLayout"));
}

export default async function HomeContentPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login?redirect=/admin/home-content");

  // The admin layout already turns non-admins away; RLS guards every write regardless.
  const { data: isAdmin } = await supabase.rpc("user_has_role", { user_uuid: user.id, role_name: "admin" });
  if (!isAdmin) redirect("/");

  // Admins see every row (the "admin all" policy), active or not.
  const [popupRes, bannersRes] = await Promise.all([
    supabase.from("home_popup").select(POPUP_COLUMNS).order("updated_at", { ascending: false }).limit(1),
    supabase.from("home_banners").select(BANNER_COLUMNS).order("sort_order", { ascending: true }),
  ]);

  return (
    <DashboardLayout title="Home Popup & Banners" sidebar={<AdminSidebar />}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Home popup &amp; banners</h1>
          <p className="mt-2 text-sm text-gray-600">
            Changes here show on the website and in the app the next time a customer opens the home screen. No app update needed.
          </p>
        </div>
        {popupRes.error || bannersRes.error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            Could not load the home content. Refresh the page or try again later.
          </div>
        ) : (
          <HomeContentAdmin
            initialPopup={(popupRes.data?.[0] as HomePopupRow | undefined) ?? null}
            initialBanners={(bannersRes.data ?? []) as HomeBannerRow[]}
          />
        )}
      </div>
    </DashboardLayout>
  );
}
