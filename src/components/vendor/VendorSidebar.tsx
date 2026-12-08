'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { isAuthorizedComboVendor } from '@/lib/constants/combo';

/**
 * The ONE vendor navigation (QA S-11c / S-03, 2 Dec 2026).
 *
 * Before, seven vendor pages each pasted their own copy of this list, and the copies drifted: /vendor/products had
 * no "Combos", /vendor/combos* had no "Analytics" or "Support". Two of the links (/vendor/analytics,
 * /vendor/support) went to 404 on every page. Now: one list, Analytics is a real page, Support goes to the
 * site-wide /support page (vendors have no separate support area).
 */
export interface VendorNavItem {
  id: string;
  label: string;
  href: string;
}

export function vendorNavItems(userId?: string): VendorNavItem[] {
  const showCombos = !!userId && isAuthorizedComboVendor(userId);
  return [
    { id: 'dashboard', label: 'Dashboard', href: '/vendor/dashboard' },
    { id: 'products', label: 'Products', href: '/vendor/products' },
    ...(showCombos ? [{ id: 'combos', label: 'Combos', href: '/vendor/combos' }] : []),
    { id: 'orders', label: 'Orders', href: '/vendor/orders' },
    { id: 'payouts', label: 'Payouts', href: '/vendor/payouts' },
    { id: 'analytics', label: 'Analytics', href: '/vendor/analytics' },
    { id: 'support', label: 'Support', href: '/support' },
    { id: 'settings', label: 'Settings', href: '/vendor/settings' },
  ];
}

export default function VendorSidebar({ userId }: { userId?: string }) {
  const pathname = usePathname() ?? '';
  const items = vendorNavItems(userId);
  return (
    <nav className="flex flex-col gap-1 text-sm" aria-label="Vendor">
      {items.map((i) => {
        const active = pathname === i.href || (i.href !== '/support' && pathname.startsWith(i.href + '/'));
        return (
          <Link
            key={i.id}
            href={i.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-h-11 items-center rounded-lg border px-3 py-2',
              active ? 'border-[var(--kb-brand)] bg-[var(--kb-brand)] font-medium text-white' : 'border-transparent text-gray-700 hover:border-gray-200 hover:bg-gray-50'
            )}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
