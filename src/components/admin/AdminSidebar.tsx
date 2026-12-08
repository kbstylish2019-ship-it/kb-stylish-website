"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Shared Admin Sidebar Navigation
 * Organized into collapsible groups for better UX.
 *
 * 2 Dec 2026: CRM is now the FIRST group, open by default, with its sub-pages listed (the owner could not find
 * the CRM because it was one line, third in "User Management"). The group containing the current page is always
 * open. Four links that led to 404 (/admin/analytics, /finance, /moderation, /settings — no such pages exist)
 * were removed; add them back when the pages are built.
 */

interface NavItem {
  id: string;
  label: string;
  href: string;
}
interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    id: "crm",
    label: "CRM",
    items: [
      { id: "crm-overview", label: "Overview", href: "/admin/crm" },
      { id: "crm-customers", label: "Customers", href: "/admin/crm/customers" },
      { id: "crm-bookings", label: "Bookings", href: "/admin/crm/bookings" },
      { id: "crm-loyalty", label: "Loyalty", href: "/admin/crm/loyalty" },
      { id: "crm-posters", label: "QR Posters", href: "/admin/crm/posters" },
    ],
  },
  {
    id: "overview",
    label: "Overview",
    items: [{ id: "dashboard", label: "Dashboard", href: "/admin/dashboard" }],
  },
  {
    id: "users",
    label: "User Management",
    items: [
      { id: "users", label: "Users", href: "/admin/users" },
      { id: "vendors", label: "Vendors", href: "/admin/vendors" },
    ],
  },
  {
    id: "curation",
    label: "Content Curation",
    items: [
      { id: "curation-brands", label: "Featured Brands", href: "/admin/curation/featured-brands" },
      { id: "curation-stylists", label: "Featured Stylists", href: "/admin/curation/featured-stylists" },
      { id: "curation-specialties", label: "Specialties", href: "/admin/curation/specialties" },
      { id: "curation-recs", label: "Recommendations", href: "/admin/curation/recommendations" },
      { id: "home-content", label: "Home Popup & Banners", href: "/admin/home-content" },
    ],
  },
  {
    id: "stylists",
    label: "Stylist Operations",
    items: [
      { id: "branches", label: "Branch Locations", href: "/admin/branches" },
      { id: "services", label: "Services", href: "/admin/services" },
      { id: "stylist-list", label: "All Stylists", href: "/admin/stylists" },
      { id: "onboard", label: "Onboard Stylist", href: "/admin/stylists/onboard" },
      { id: "schedules", label: "Manage Schedules", href: "/admin/schedules/manage" },
      { id: "overrides", label: "Schedule Overrides", href: "/admin/schedules/overrides" },
      { id: "stylist-revenue", label: "Service Revenue", href: "/admin/stylist-revenue" },
    ],
  },
  {
    id: "commerce",
    label: "Commerce & Finance",
    items: [
      { id: "categories", label: "Categories", href: "/admin/categories" },
      { id: "payouts", label: "Payouts", href: "/admin/payouts" },
    ],
  },
  {
    id: "support",
    label: "Customer Support",
    items: [{ id: "support-tickets", label: "Support Tickets", href: "/admin/support" }],
  },
  {
    id: "system",
    label: "System",
    items: [{ id: "audit", label: "Audit Logs", href: "/admin/logs/audit" }],
  },
];

/** The most specific nav item for a path (longest matching href), so /admin/crm/customers/x highlights "Customers" and not "Overview". */
export function activeNavId(pathname: string, groups: NavGroup[] = ADMIN_NAV_GROUPS): string | null {
  let best: { id: string; len: number } | null = null;
  for (const g of groups) {
    for (const item of g.items) {
      const hit = pathname === item.href || pathname.startsWith(item.href + "/");
      if (hit && (!best || item.href.length > best.len)) best = { id: item.id, len: item.href.length };
    }
  }
  return best?.id ?? null;
}

export default function AdminSidebar() {
  const pathname = usePathname() ?? "";
  const activeId = activeNavId(pathname);
  const activeGroupId = ADMIN_NAV_GROUPS.find((g) => g.items.some((i) => i.id === activeId))?.id;

  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(
    // CRM is always open by default; so is the group of the page you are on.
    () => new Set(["crm", ...(activeGroupId ? [activeGroupId] : [])])
  );

  const toggleGroup = (groupId: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  return (
    <nav className="flex flex-col gap-3 text-sm max-h-[70vh] overflow-y-auto pr-1 lg:max-h-none" aria-label="Admin">
      {ADMIN_NAV_GROUPS.map((group) => {
        const isExpanded = expandedGroups.has(group.id);

        return (
          <div key={group.id} className="space-y-1">
            {/* Group Header */}
            <button
              onClick={() => toggleGroup(group.id)}
              aria-expanded={isExpanded}
              className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-wider text-gray-500 hover:bg-gray-100 hover:text-gray-700"
            >
              <span>{group.label}</span>
              {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>

            {/* Group Items */}
            {isExpanded && (
              <div className="ml-2 space-y-0.5 border-l border-gray-200 pl-2">
                {group.items.map((item) => {
                  const active = item.id === activeId;
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center rounded-lg px-3 py-2 ring-1 ring-transparent",
                        active
                          ? "bg-[var(--kb-brand)] font-medium text-white"
                          : "text-gray-700 hover:bg-gray-100 hover:ring-gray-200"
                      )}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
