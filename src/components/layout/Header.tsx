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
/** Phone chip row under the search (client mockup, 9 Dec 2026). Only real categories and pages - no invented offers. */
const QUICK_CHIPS = [
  { href: "/book-a-stylist", label: "Salon Booking", icon: Scissors },
  { href: "/shop?category=skincare", label: "Skincare" },
  { href: "/shop?category=hair-care", label: "Hair Care" },
  { href: "/shop?category=nail-manicure", label: "Nails" },
  { href: "/shop?category=salon-tools-equipments", label: "Salon Tools" },
  { href: "/shop", label: "Shop All", icon: ShoppingBag },
];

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
  const mobileDockRef = useRef<HTMLDivElement>(null);
  const desktopBarRef = useRef<HTMLDivElement>(null);
  const [docked, setDocked] = useState(false);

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

  // Docked state: the search row (phones) / blue bar (desktop) is position:sticky and native-scrolls into place;
  // once it touches the top we slide the badge + cart in. No fixed overlay, no layout shift.
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = [mobileDockRef.current, desktopBarRef.current].find((n) => n && n.offsetParent !== null);
      setDocked(!!el && window.scrollY > 0 && el.getBoundingClientRect().top <= 0.5);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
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
    // display:contents keeps the landmark while letting the bars stick against <body>.
    <header className="contents">
      {/* Utility strip - desktop only (phones get the same links in the menu sheet) */}
      <div className="hidden border-b border-white/15 bg-[var(--kb-brand-blue-dark)] text-[13px] text-white md:block">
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

      {/* Main bar: white so the logo sits on its own white ground (client, 9 Dec 2026), logo centred, menu left, account + cart right. */}
      <div
        ref={desktopBarRef}
        className={cn(
          "bg-white text-brand transition-shadow duration-300 lg:sticky lg:top-0 lg:z-50 lg:border-b lg:border-border/60",
          docked && "lg:shadow-[0_10px_24px_-14px_rgba(0,40,90,0.35)]"
        )}
      >
        <div className="mx-auto grid h-16 max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 sm:px-4 md:h-[76px] lg:flex lg:h-[72px] lg:gap-8">
          <div className="flex items-center gap-1 lg:hidden">
            {/* Phone/tablet: hamburger -> sheet with every link */}
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="-ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] text-brand hover:bg-secondary lg:hidden"
              aria-label="Toggle menu"
              aria-expanded={menuOpen}
              aria-haspopup="dialog"
            >
              <Menu className="h-6 w-6" />
            </button>
          </div>

          <Link href="/" aria-label="KB Stylish home" className="flex shrink-0 items-center justify-center">
            <Logo tone="light" layout="stacked" height={40} className="md:hidden" priority />
            <Logo tone="light" layout="stacked" height={50} className="hidden md:inline-flex" priority />
          </Link>

          {/* Desktop: search lives in the blue bar, between logo and account/cart */}
          <div className="hidden min-w-0 flex-1 lg:block">
            <HeaderSearch id="site-search-desktop" className="mx-auto max-w-[680px]" />
          </div>

          <div className="flex items-center justify-end gap-1 lg:shrink-0 lg:gap-2">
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
                  className="flex h-11 items-center gap-2 rounded-[10px] px-2 text-brand hover:bg-secondary"
                >
                  <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-secondary text-primary">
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
                    className="absolute right-0 z-50 mt-2 max-h-[80vh] w-72 overflow-y-auto rounded-xl border border-border bg-white py-2 text-foreground shadow-xl"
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
                className="hidden h-11 items-center gap-2 rounded-[10px] px-3 text-sm font-semibold text-brand hover:bg-secondary md:flex"
              >
                <User className="h-5 w-5" />
                <span className="hidden text-left leading-tight lg:block">
                  <span className="block text-[11px] font-normal text-muted-foreground">Hello, sign in</span>
                  Login / Register
                </span>
              </Link>
            )}

            {cartLink}
          </div>
        </div>
      </div>

      {/* Phones/tablets: the search row sticks to the top; once docked it gains a shadow and the badge + cart slide in. */}
      <div
        ref={mobileDockRef}
        className={cn(
          "sticky top-0 z-50 transition-[background-color,box-shadow] duration-300 lg:hidden",
          "bg-white", docked && "shadow-[0_10px_24px_-14px_rgba(0,40,90,0.35)]"
        )}
      >
        <div className="mx-auto flex h-[60px] max-w-3xl items-center px-3 sm:px-4">
          <Link
            href="/"
            aria-label="KB Stylish home"
            tabIndex={docked ? 0 : -1}
            aria-hidden={!docked}
            className={cn(
              "flex shrink-0 items-center overflow-hidden transition-[max-width,opacity,margin] duration-300 ease-out motion-reduce:transition-none",
              docked ? "mr-2.5 max-w-12 opacity-100" : "mr-0 max-w-0 opacity-0"
            )}
          >
            <Logo tone="light" variant="badge" height={36} />
          </Link>
          <HeaderSearch id="site-search" className="min-w-0 flex-1" />
          <div
            aria-hidden={!docked}
            inert={!docked}
            className={cn(
              "flex shrink-0 items-center transition-[max-width,opacity,margin] duration-300 ease-out motion-reduce:transition-none",
              docked ? "ml-2.5 max-w-16 opacity-100" : "ml-0 max-w-0 overflow-hidden opacity-0"
            )}
          >
            {cartLink}
          </div>
        </div>
      </div>
      {/* wrapper carries lg:hidden: .snap-rail's own display:flex would beat a utility class on the nav itself */}
      <div className="border-b border-border/60 bg-white lg:hidden">
      <nav aria-label="Quick links" className="snap-rail scroll-px-3 gap-2 px-3 pb-2.5 md:justify-center">
        {QUICK_CHIPS.map((c, i) => (
          <Link
            key={c.href}
            href={c.href}
            className={cn(
              "flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold",
              i === 0 ? "border-primary bg-primary text-white" : "border-brand-blue/25 bg-white text-brand-blue"
            )}
          >
            {c.icon && <c.icon className="h-4 w-4" />}
            {c.label}
          </Link>
        ))}
      </nav>
      </div>

      {/* Desktop category bar under the blue bar */}
      <div className="hidden border-b border-border/70 bg-white lg:block">
        <nav aria-label="Categories" className="mx-auto flex h-12 max-w-7xl items-center gap-1 px-4">
          {QUICK_CHIPS.map((c, i) => (
            <Link
              key={c.href}
              href={c.href}
              className={cn(
                "flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors",
                i === 0 ? "bg-secondary text-brand-blue" : "text-foreground/80 hover:bg-secondary hover:text-brand-blue"
              )}
            >
              {c.icon && <c.icon className="h-4 w-4" />}
              {c.label}
            </Link>
          ))}
        </nav>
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
