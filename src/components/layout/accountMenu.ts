import {
  User,
  Calendar,
  Package,
  LayoutDashboard,
  Store,
  Users,
  Scissors,
  Settings,
  Wallet,
  Briefcase,
  Star,
  Gift,
  Headset,
  ContactRound,
  type LucideIcon,
} from "lucide-react";

/**
 * Grouped account-menu model shared by the desktop dropdown and the phone menu sheet.
 *
 * QA S-11 (2026-11-30): the menu listed "My Bookings" twice (stylist -> /stylist/bookings and customer -> /bookings)
 * with no group labels, and had no link to Payouts / Reviews / Combos / Stylist profile. Now: one heading per role,
 * and the stylist's appointments page is labelled "Appointments" so "My Bookings" (the customer's own) appears once.
 * Only routes that exist in src/app are linked (vendor Analytics/Support 404 per QA S-03, so they are NOT here).
 */
export interface MenuItem {
  label: string;
  href: string;
  icon: LucideIcon;
}
export interface MenuGroup {
  heading: string;
  items: MenuItem[];
}

const MY_ACCOUNT: MenuGroup = {
  heading: "My account",
  items: [
    { label: "My Profile", href: "/profile", icon: User },
    { label: "My Bookings", href: "/bookings", icon: Calendar },
    { label: "Track Order", href: "/track-order", icon: Package },
  ],
};

const VENDOR: MenuGroup = {
  heading: "Vendor",
  items: [
    { label: "Vendor Dashboard", href: "/vendor/dashboard", icon: LayoutDashboard },
    { label: "My Products", href: "/vendor/products", icon: Package },
    { label: "Combos", href: "/vendor/combos", icon: Gift },
    { label: "Vendor Orders", href: "/vendor/orders", icon: Package },
    { label: "Payouts", href: "/vendor/payouts", icon: Wallet },
    { label: "Vendor Settings", href: "/vendor/settings", icon: Settings },
  ],
};

const STYLIST: MenuGroup = {
  heading: "Stylist",
  items: [
    { label: "Stylist Dashboard", href: "/stylist/dashboard", icon: LayoutDashboard },
    { label: "Appointments", href: "/stylist/bookings", icon: Calendar },
    { label: "My Schedule", href: "/stylist/schedule", icon: Calendar },
    { label: "My Work", href: "/stylist/earnings", icon: Briefcase },
    { label: "Reviews", href: "/stylist/reviews", icon: Star },
    { label: "Stylist Profile", href: "/stylist/profile", icon: Scissors },
  ],
};

const ADMIN: MenuGroup = {
  heading: "Admin",
  items: [
    { label: "Admin Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
    // Built by the CRM agent (2 Dec 2026) - linked here, not owned here.
    { label: "CRM", href: "/admin/crm/customers", icon: ContactRound },
    { label: "Users", href: "/admin/users", icon: Users },
    { label: "Vendors", href: "/admin/vendors", icon: Store },
    { label: "Stylists", href: "/admin/stylists", icon: Scissors },
    { label: "Support Tickets", href: "/admin/support", icon: Headset },
  ],
};

/** Build the menu for a set of role names (as returned by /api/user/roles). Every signed-in user gets "My account". */
export function buildMenuGroups(roles: string[]): MenuGroup[] {
  const groups: MenuGroup[] = [MY_ACCOUNT];
  if (roles.includes("admin")) groups.push(ADMIN);
  if (roles.includes("vendor")) groups.push(VENDOR);
  if (roles.includes("stylist")) groups.push(STYLIST);

  // Defensive de-dupe by href across groups (first one wins) so a future edit cannot reintroduce S-11a.
  const seen = new Set<string>();
  return groups
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => (seen.has(i.href) ? false : (seen.add(i.href), true))),
    }))
    .filter((g) => g.items.length > 0);
}

export function primaryRoleLabel(roles: string[]): string {
  if (roles.includes("admin")) return "Admin";
  if (roles.includes("vendor")) return "Vendor";
  if (roles.includes("stylist")) return "Stylist";
  return "Customer";
}
