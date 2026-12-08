"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShoppingCart,
  User,
  Menu,
  Phone,
  ChevronDown,
  LogOut,
  Scissors,
  Store,
  LifeBuoy,
  Home,
  ShoppingBag,
} from "lucide-react";
import { useDecoupledCartStore } from "@/lib/store/decoupledCartStore";
import { createClient } from "@/lib/supabase/client";
import { DELIVERY_SHORT } from "@/lib/constants/delivery";
import Logo from "@/components/brand/Logo";
import HeaderSearch from "@/components/layout/HeaderSearch";
import { buildMenuGroups, primaryRoleLabel } from "@/components/layout/accountMenu";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

interface HeaderProps {
  isAuthed?: boolean;
}

interface UserInfo {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
}

/** Links that must always be reachable (brief item 3): Shop / Book a Stylist / Become a Seller / Help. */
const PRIMARY_LINKS = [
  { href: "/shop", label: "Shop", icon: ShoppingBag },
  { href: "/book-a-stylist", label: "Book a Stylist", icon: Scissors },
  { href: "/vendor/apply", label: "Become a Seller", icon: Store },
  { href: "/support", label: "Help & Support", icon: LifeBuoy },
];

export default function Header({ isAuthed = false }: HeaderProps) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [userRoles, setUserRoles] = useState<string[]>([]);
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const totalItems = useDecoupledCartStore((state) => state.totalItems);

  // Fetch user roles when authenticated (same endpoint as before - contract unchanged).
  useEffect(() => {
    async function fetchUserRoles() {
      if (!isAuthed) {
        setUserRoles([]);
        setUserInfo(null);
        return;
      }
      try {
        const response = await fetch("/api/user/roles");
        if (response.ok) {
          const data = await response.json();
          setUserRoles(data.roles || ["customer"]);
          setUserInfo(data.user || null);
        }
      } catch (error) {
        console.error("Failed to fetch user roles:", error);
        setUserRoles(["customer"]);
      }
    }
    fetchUserRoles();
  }, [isAuthed]);

  // Close the desktop dropdown on outside click / Escape.
  useEffect(() => {
    function onDown(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) setUserMenuOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setUserMenuOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      useDecoupledCartStore.getState().clearCart();
      router.push("/");
      router.refresh();
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      setIsLoggingOut(false);
      setUserMenuOpen(false);
      setMenuOpen(false);
    }
  };

  const groups = buildMenuGroups(userRoles.length ? userRoles : ["customer"]);
  const roleLabel = primaryRoleLabel(userRoles);
  const displayName = userInfo?.displayName || "Account";
  const cartLabel = totalItems > 0 ? `Cart, ${totalItems} item${totalItems === 1 ? "" : "s"}` : "Cart";

  const cartLink = (
    <Link
      href="/cart"
      data-testid="cart-button"
      aria-label={cartLabel}
      className="relative flex h-11 min-w-11 items-center justify-center gap-2 rounded-[10px] bg-gold px-2.5 text-brand transition-colors hover:bg-[var(--kb-gold-bright)] lg:px-4"
    >
      <span className="relative">
        <ShoppingCart className="h-6 w-6" />
        {totalItems > 0 && (
          <span
            data-testid="cart-badge"
            className="absolute -right-2.5 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-sale px-1 text-[11px] font-bold leading-none text-white"
          >
            {totalItems > 99 ? "99+" : totalItems}
          </span>
        )}
      </span>
      <span className="hidden text-sm font-semibold lg:inline">Cart</span>
    </Link>
  );

  return (
    <header className="sticky top-0 z-50 w-full bg-white shadow-[0_1px_0_0_rgba(0,0,0,0.06)]">
      {/* Utility strip - desktop only (phones get the same links in the menu sheet) */}
      <div className="hidden bg-primary text-[13px] text-white md:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-1.5">
          <div className="flex items-center gap-4">
            <a href="tel:+9779801227448" className="flex items-center gap-1.5 font-medium hover:text-gold">
              <Phone className="h-3.5 w-3.5" />
              +977 9801227448
            </a>
            <span className="text-white/40">|</span>
            <span className="text-white/85">{DELIVERY_SHORT}</span>
          </div>
          <nav aria-label="Quick links" className="flex items-center gap-5">
            <Link href="/book-a-stylist" className="font-medium hover:text-gold">
              Book a Stylist
            </Link>
            <Link href="/vendor/apply" className="font-medium hover:text-gold">
              Become a Seller
            </Link>
            <Link href="/support" className="font-medium hover:text-gold">
              Help &amp; Support
            </Link>
          </nav>
        </div>
      </div>

      {/* Main bar */}
      <div className="mx-auto max-w-7xl px-3 sm:px-4">
        <div className="flex h-14 items-center gap-2 md:h-[68px] md:gap-6">
          {/* Phone: hamburger -> sheet with every link */}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="-ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] text-primary hover:bg-secondary lg:hidden"
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            aria-haspopup="dialog"
          >
            <Menu className="h-6 w-6" />
          </button>

          <Link href="/" aria-label="KB Stylish home" className="flex shrink-0 items-center">
            <Logo tone="light" height={32} className="md:hidden" priority />
            <Logo tone="light" height={42} className="hidden md:inline-flex" priority />
          </Link>

          {/* Desktop search (big, centre) */}
          <div className="hidden max-w-3xl flex-1 md:block">
            <HeaderSearch id="site-search-desktop" />
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-1 md:ml-0">
            {/* Desktop primary links */}
            <nav aria-label="Main" className="hidden items-center gap-1 xl:flex">
              <Link
                href="/shop"
                className="flex h-11 items-center rounded-[10px] px-3 text-sm font-semibold text-foreground hover:bg-secondary"
              >
                Shop
              </Link>
              <Link
                href="/book-a-stylist"
                className="flex h-11 items-center rounded-[10px] px-3 text-sm font-semibold text-foreground hover:bg-secondary"
              >
                Book a Stylist
              </Link>
            </nav>

            {/* Account (desktop dropdown; on phones the bottom nav + sheet cover it) */}
            {isAuthed ? (
              <div className="relative hidden md:block" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((o) => !o)}
                  // QA W-12 (2 Dec 2026): below lg this button is only an avatar, so it had no accessible name.
                  aria-label={`Account menu${userInfo?.displayName ? ` for ${userInfo.displayName}` : ''}`}
                  aria-haspopup="menu"
                  aria-expanded={userMenuOpen}
                  className="flex h-11 items-center gap-2 rounded-[10px] px-2 text-primary hover:bg-secondary"
                >
                  <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-secondary">
                    {userInfo?.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={userInfo.avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
                    ) : (
                      <User className="h-5 w-5" />
                    )}
                  </span>
                  <span className="hidden text-left lg:block">
                    <span className="block max-w-[120px] truncate text-[11px] leading-tight text-muted-foreground">
                      Hello, {displayName}
                    </span>
                    <span className="flex items-center gap-1 text-sm font-semibold leading-tight">
                      {roleLabel}
                      <ChevronDown className={cn("h-4 w-4 transition-transform", userMenuOpen && "rotate-180")} />
                    </span>
                  </span>
                </button>

                {userMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 z-50 mt-2 max-h-[80vh] w-72 overflow-y-auto rounded-xl border border-border bg-white py-2 shadow-xl"
                  >
                    <div className="border-b border-border px-4 pb-3 pt-1">
                      <p className="truncate font-semibold text-foreground">{displayName}</p>
                      <p className="truncate text-sm text-muted-foreground">{userInfo?.email}</p>
                    </div>
                    {groups.map((group) => (
                      <div key={group.heading} className="border-b border-border py-1 last:border-b-0">
                        <p className="px-4 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                          {group.heading}
                        </p>
                        {group.items.map((item) => (
                          <Link
                            key={item.href}
                            href={item.href}
                            role="menuitem"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex min-h-11 items-center gap-3 px-4 text-sm text-foreground hover:bg-secondary"
                          >
                            <item.icon className="h-4 w-4 text-brand-blue" />
                            {item.label}
                          </Link>
                        ))}
                      </div>
                    ))}
                    <div className="border-t border-border pt-1">
                      <button
                        type="button"
                        onClick={handleLogout}
                        disabled={isLoggingOut}
                        role="menuitem"
                        className="flex min-h-11 w-full items-center gap-3 px-4 text-sm font-medium text-sale hover:bg-red-50 disabled:opacity-50"
                      >
                        <LogOut className="h-4 w-4" />
                        {isLoggingOut ? "Logging out..." : "Log out"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/auth/login"
                className="hidden h-11 items-center gap-2 rounded-[10px] px-3 text-sm font-semibold text-primary hover:bg-secondary md:flex"
              >
                <User className="h-5 w-5" />
                <span>Login / Register</span>
              </Link>
            )}

            {cartLink}
          </div>
        </div>

        {/* Phone: search row under the bar */}
        <div className="pb-2.5 md:hidden">
          <HeaderSearch id="site-search-mobile" />
        </div>
      </div>

      {/* Phone / tablet menu sheet */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="overflow-y-auto" aria-describedby={undefined}>
          <SheetHeader>
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <Logo tone="light" height={30} />
          </SheetHeader>

          <div className="flex-1 overflow-y-auto pb-6">
            {isAuthed ? (
              <div className="mx-4 mt-4 rounded-xl bg-secondary p-3">
                <p className="truncate font-semibold text-primary">{displayName}</p>
                <p className="truncate text-xs text-muted-foreground">{userInfo?.email || roleLabel}</p>
              </div>
            ) : (
              <div className="mx-4 mt-4 grid grid-cols-2 gap-2">
                <SheetClose asChild>
                  <Link
                    href="/auth/login"
                    className="flex min-h-11 items-center justify-center rounded-[10px] bg-primary text-sm font-semibold text-white"
                  >
                    Login
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <Link
                    href="/auth/login?mode=register"
                    className="flex min-h-11 items-center justify-center rounded-[10px] border-2 border-primary text-sm font-semibold text-primary"
                  >
                    Register
                  </Link>
                </SheetClose>
              </div>
            )}

            <nav aria-label="Menu" className="mt-2">
              <SheetClose asChild>
                <Link href="/" className="flex min-h-12 items-center gap-3 px-4 text-sm font-medium hover:bg-secondary">
                  <Home className="h-5 w-5 text-brand-blue" />
                  Home
                </Link>
              </SheetClose>
              {PRIMARY_LINKS.map((l) => (
                <SheetClose asChild key={l.href}>
                  <Link href={l.href} className="flex min-h-12 items-center gap-3 px-4 text-sm font-medium hover:bg-secondary">
                    <l.icon className="h-5 w-5 text-brand-blue" />
                    {l.label}
                  </Link>
                </SheetClose>
              ))}

              {isAuthed &&
                groups.map((group) => (
                  <div key={group.heading} className="mt-2 border-t border-border pt-2">
                    <p className="px-4 pb-1 pt-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                      {group.heading}
                    </p>
                    {group.items.map((item) => (
                      <SheetClose asChild key={item.href}>
                        <Link href={item.href} className="flex min-h-12 items-center gap-3 px-4 text-sm hover:bg-secondary">
                          <item.icon className="h-5 w-5 text-brand-blue" />
                          {item.label}
                        </Link>
                      </SheetClose>
                    ))}
                  </div>
                ))}

              {isAuthed && (
                <div className="mt-2 border-t border-border pt-2">
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="flex min-h-12 w-full items-center gap-3 px-4 text-sm font-medium text-sale hover:bg-red-50 disabled:opacity-50"
                  >
                    <LogOut className="h-5 w-5" />
                    {isLoggingOut ? "Logging out..." : "Log out"}
                  </button>
                </div>
              )}
            </nav>

            <p className="mt-4 px-4 text-xs text-muted-foreground">{DELIVERY_SHORT}</p>
            <a href="tel:+9779801227448" className="mt-1 flex min-h-11 items-center gap-2 px-4 text-sm font-medium text-primary">
              <Phone className="h-4 w-4" />
              +977 9801227448
            </a>
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}
