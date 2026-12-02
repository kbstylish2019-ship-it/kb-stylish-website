import React from 'react';
import CrmShell from '@/components/admin/crm/CrmShell';

/** Shell for every /admin/crm/* page: admin sidebar + the CRM sub-navigation (Overview, Customers, Bookings, Loyalty, Posters). */
export default function CrmLayout({ children }: { children: React.ReactNode }) {
  return <CrmShell>{children}</CrmShell>;
}
