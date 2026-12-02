'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import DashboardLayout from '@/components/layout/DashboardLayout';
import AdminSidebar from '@/components/admin/AdminSidebar';
import CrmSubNav from '@/components/admin/crm/CrmSubNav';

/**
 * Shell for every /admin/crm/* page: admin sidebar + the CRM sub-navigation.
 *
 * The QR-poster page is printed on paper, and before 2 Dec 2026 it rendered with no dashboard chrome. It now sits
 * inside the CRM shell like every other CRM page, so on that one page a print-only stylesheet hides the sidebar,
 * the "CRM" title row and the sub-nav again — the printout stays posters only.
 */
export default function CrmShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '';
  const printing = pathname.startsWith('/admin/crm/posters');
  return (
    <DashboardLayout title="CRM" sidebar={<AdminSidebar />}>
      {printing && (
        <style>{`@media print {
          main > div > aside, #admin-sidebar-mobile, main section > div:first-child { display: none !important; }
          main { padding: 0 !important; max-width: none !important; }
          main > div { display: block !important; }
        }`}</style>
      )}
      {/* grid-cols-[minmax(0,1fr)] on the phone (W-AD1, 2 Dec 2026): with no explicit column the implicit `auto`
          track was sized by the tab strip's min-content (586 px), so every /admin/crm page laid out 586 px wide at a
          390 px viewport and scrolled sideways by 196 px. A minmax(0,1fr) track lets the strip scroll inside itself. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[180px_minmax(0,1fr)] lg:gap-6">
        <CrmSubNav />
        <div className="min-w-0 space-y-4">{children}</div>
      </div>
    </DashboardLayout>
  );
}
