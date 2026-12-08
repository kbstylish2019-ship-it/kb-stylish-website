'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Users, CalendarDays, Gift, QrCode } from 'lucide-react';
import { cn } from '@/lib/utils';

export const CRM_NAV = [
  { href: '/admin/crm', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/crm/customers', label: 'Customers', icon: Users },
  { href: '/admin/crm/bookings', label: 'Bookings', icon: CalendarDays },
  { href: '/admin/crm/loyalty', label: 'Loyalty', icon: Gift },
  { href: '/admin/crm/posters', label: 'QR Posters', icon: QrCode },
] as const;

/**
 * CRM sub-navigation. A vertical list on desktop; on a phone it becomes one scrolling row of tabs so the owner
 * can switch between Overview / Customers / Bookings with a thumb. Each target is at least 44 px tall.
 */
export default function CrmSubNav() {
  const pathname = usePathname() ?? '';
  return (
    <nav aria-label="CRM sections" className="min-w-0 max-w-full print:hidden">
      <ul className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
        {CRM_NAV.map((item) => {
          const active = 'exact' in item && item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center gap-2 rounded-[10px] px-3 text-sm font-medium transition-colors',
                  active ? 'bg-[var(--kb-brand)] text-white' : 'bg-white text-[#111827] ring-1 ring-gray-200 hover:bg-gray-50 lg:bg-transparent lg:ring-0'
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
