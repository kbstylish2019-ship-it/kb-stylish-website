"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Home, ShoppingBag, CalendarCheck, ShoppingCart, User } from "lucide-react";
import { useDecoupledCartStore } from "@/lib/store/decoupledCartStore";
import { cn } from "@/lib/utils";

/**
 * Sticky bottom navigation for phones (< 768px): Home, Shop, Book, Cart, Account (DESIGN-SYSTEM.md / Daraz pattern).
 *
 * Shown only on storefront pages. It is hidden where something else owns the bottom edge or the page is not
 * storefront: the product page (its own sticky Add-to-cart / Buy-now bar), checkout, auth, payment/confirmation,
 * and the admin / vendor / stylist dashboards (they have their own navigation).
 * While visible it adds `has-bottom-nav` to <body> (globals.css) so the footer is never covered.
 */
const HIDDEN_PREFIXES = [
  "/product",
  "/checkout",
  "/auth",
  "/payment",
  "/order-confirmation",
  "/admin",
  "/vendor",
  "/stylist",
];

export default function BottomNav({ isAuthed = false }: { isAuthed?: boolean }) {
  const pathname = usePathname() || "/";
  const totalItems = useDecoupledCartStore((s) => s.totalItems);
  const hidden = HIDDEN_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));

  useEffect(() => {
    if (hidden) return;
    document.body.classList.add("has-bottom-nav");
    return () => document.body.classList.remove("has-bottom-nav");
  }, [hidden]);

  if (hidden) return null;

  const items = [
    { href: "/", label: "Home", icon: Home, match: (p: string) => p === "/" },
    { href: "/shop", label: "Shop", icon: ShoppingBag, match: (p: string) => p.startsWith("/shop") },
    { href: "/book-a-stylist", label: "Book Salon", icon: CalendarCheck, match: (p: string) => p.startsWith("/book-a-stylist") },
    { href: "/cart", label: "Cart", icon: ShoppingCart, match: (p: string) => p.startsWith("/cart"), badge: totalItems },
    {
      href: isAuthed ? "/profile" : "/auth/login",
      label: "Account",
      icon: User,
      match: (p: string) => p.startsWith("/profile") || p.startsWith("/bookings") || p.startsWith("/auth"),
    },
  ];

  return (
    <nav
      aria-label="Bottom navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_10px_rgba(0,0,0,0.06)] md:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-5">
        {items.map((item) => {
          const active = item.match(pathname);
          return (
            <li key={item.label}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-full min-h-11 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              >
                <span className="relative">
                  <item.icon className={cn("h-6 w-6", active && "stroke-[2.4]")} />
                  {!!item.badge && item.badge > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-sale px-1 text-[10px] font-bold leading-none text-white">
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  )}
                </span>
                {item.label}
                {active && <span className="absolute inset-x-5 bottom-1 h-0.5 rounded-full bg-primary" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
