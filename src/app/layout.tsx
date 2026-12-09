import { devLog } from '@/lib/devLog';
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import dynamic from "next/dynamic";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { CartInitializer } from "@/components/CartInitializer";
import { AuthSessionManager } from "@/components/AuthSessionManager";
import ToastProvider from "@/components/ui/ToastProvider";
import BottomNav from "@/components/layout/BottomNav";
import { createServerClient } from '@supabase/ssr';
import type { UserCapability } from "@/lib/types";

// Defer Header to reduce initial JS; render a lightweight skeleton during loading
const Header = dynamic(() => import("@/components/layout/Header"), {
  loading: () => (
    // White skeleton the same height as the real header (phone: bar + search row; desktop: strip + bar) so nothing jumps.
    <div className="sticky top-0 z-50 h-[104px] bg-white shadow-[0_1px_0_0_rgba(0,0,0,0.06)] md:h-[104px]" aria-label="Loading header" />
  ),
});

// Lazy load Footer as it's below the fold
const Footer = dynamic(() => import("@/components/layout/Footer"), {
  loading: () => <div className="h-64 mt-10 animate-pulse bg-primary/90" />,
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

// Phone browser chrome takes the brand navy; width=device-width is what makes every responsive rule below apply.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0B2A5B",
};

export const metadata: Metadata = {
  // QA W-07 (2026-11-30): every page used to be just "KB Stylish"; children set a short title
  // and the template appends the brand.
  title: { default: "KB Stylish", template: "%s | KB Stylish" },
  description: "KB Stylish — Nepal's premier multi-vendor fashion and style marketplace.",
  openGraph: {
    siteName: "KB Stylish",
    title: "KB Stylish",
    description: "Hair, beauty and style products and salon bookings in Nepal.",
    type: "website",
    // Square brand mark (the white-KB wordmark is invisible on the light cards social apps draw).
    images: [{ url: "/brand/kb-mark.png", width: 580, height: 580, alt: "KB Stylish" }],
  },
  twitter: { card: "summary", title: "KB Stylish", images: ["/brand/kb-mark.png"] },
  icons: {
    // Square icons only - browser shortcut tiles ignore non-square images
    // (the wide wordmark logo was why tiles fell back to the grey globe).
    icon: [
      { url: "/favicon.ico", type: "image/x-icon", sizes: "48x48" },
      { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icons/icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180" },
    ],
  },
};

/**
 * Fetches the initial cart off the critical path and hands it to the client store.
 * Falls back to CartInitializer's own client-side fetch (initialCart=null) if the Edge Function fails.
 */
async function ServerCart({
  accessToken,
  guestToken,
  isAuthenticated,
}: {
  accessToken: string | null;
  guestToken: string | null;
  isAuthenticated: boolean;
}) {
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  // Edge Function does NOT read cookies - it requires the x-guest-token header.
  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'apikey': anonKey,
    'Authorization': `Bearer ${accessToken ?? anonKey}`,
  };
  if (guestToken) {
    requestHeaders['x-guest-token'] = guestToken;
    devLog('[RootLayout] Setting x-guest-token header');
  }

  let initialCart = null;
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/cart-manager`,
      {
        method: 'POST',
        headers: requestHeaders,
        body: JSON.stringify({ action: 'get' }),
        cache: 'no-store', // Always fetch fresh cart data
      }
    );
    const data = await response.json();
    if (data.success && data.cart) {
      initialCart = data.cart;
      devLog('[RootLayout] Server-fetched cart:', {
        cartId: data.cart.id,
        itemCount: (data.cart.item_count ?? data.cart.items?.length ?? data.cart.cart_items?.length ?? 0),
        isGuest: !data.cart.user_id,
      });
    }
  } catch (error) {
    console.error('[RootLayout] Failed to fetch initial cart:', error);
    // CartInitializer fetches client-side as fallback
  }

  return <CartInitializer initialCart={initialCart} isAuthenticated={isAuthenticated} />;
}

/**
 * Root Layout - Server Component
 * Implements server-side cart hydration as per Production-Grade Integration Blueprint v1.0
 */
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // ============ Server-Side Cart Fetching ============
  const cookieStore = await cookies();

  // Create Supabase server client
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing user sessions.
          }
        },
      },
    }
  );

  // Get user session
  const { data: { session } } = await supabase.auth.getSession();
  const isAuthenticated = !!session?.user;

  // Perf (2 Dec 2026, build E): the cart-manager Edge Function call used to be awaited HERE, so no HTML
  // byte left the server until that round trip (cold starts included) finished, on every page.
  // It now lives in <ServerCart/> inside <Suspense>: the shell streams immediately and the cart snapshot
  // follows in the same response. Only the cheap cookie/session read stays blocking (Header needs isAuthed).
  const accessToken = session?.access_token ?? null;
  const guestToken = cookieStore.get('guest_token')?.value ?? null;

  // TODO: Replace with real capability hydration from auth/session
  const guestCapabilities: UserCapability[] = [
    "view_shop",
    "view_about",
    "apply_vendor",
    "view_cart",
  ];

  return (
    <html lang="en" data-theme="logo" suppressHydrationWarning>
      <body className={`${inter.variable} antialiased bg-background text-foreground`}>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=new URLSearchParams(location.search).get('theme');if(t)localStorage.setItem('kb_theme',t);if(localStorage.getItem('kb_theme')==='default')delete document.documentElement.dataset.theme}catch(e){}",
          }}
        />
        {/* Initialize client-side cart store with server data */}
        <Suspense fallback={null}>
          <ServerCart
            accessToken={accessToken}
            guestToken={guestToken}
            isAuthenticated={isAuthenticated}
          />
        </Suspense>

        {/* CRITICAL: Manage auth session changes for cart */}
        <AuthSessionManager />

        {/* Header now gets cart data from the store */}
        <Header isAuthed={isAuthenticated} />

        {children}

        <Footer />

        {/* Phone-only sticky bottom nav (hidden on PDP/checkout/auth/dashboards - see BottomNav.tsx) */}
        <BottomNav isAuthed={isAuthenticated} />

        {/* Without this, every toast.success/toast.error call in the app is a no-op. */}
        <ToastProvider />
      </body>
    </html>
  );
}
