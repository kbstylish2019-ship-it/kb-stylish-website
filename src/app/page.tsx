import { Suspense } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  fetchTrendingProducts,
  fetchProductsByCategory,
  type CategoryProduct,
} from "@/lib/apiClient";
import {
  ChevronRight,
  Truck,
  ShieldCheck,
  Clock,
  Headset,
  Scissors,
  Crown,
  Smartphone,
  Phone,
  MessageCircle,
  CalendarCheck,
  SearchX,
} from "lucide-react";
import { getLoyaltyProgramConfig } from "@/lib/loyalty/config";
import { Skeleton } from "@/components/ui/skeleton";
import { LoyaltyCard } from "@/components/loyalty/LoyaltyCard";
import { DELIVERY_TILE_DESC, DELIVERY_TILE_TITLE } from "@/lib/constants/delivery";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { absolute: "KB Stylish — Fashion, Beauty & Stylists in Nepal" },
};

// Lazy load components for better performance
const HeroBanner = dynamic(() => import("@/components/homepage/HeroBanner"), {
  loading: () => <Skeleton className="aspect-[9/5] rounded-2xl sm:aspect-[3/1]" />,
});

const OfferPopup = dynamic(() => import("@/components/homepage/OfferPopup"));

const CategoryStrip = dynamic(() => import("@/components/homepage/CategoryStrip"), {
  loading: () => <Skeleton className="h-24" />,
});

const ProductSection = dynamic(() => import("@/components/homepage/ProductSection"), {
  loading: () => <Skeleton className="h-96 rounded-2xl" />,
});

// Trust tiles. The delivery line comes from the ONE delivery constant (QA W-23 / S-05); the old
// "Free delivery on orders above Rs. 2000" claim is gone.
const valueProps = [
  { icon: Truck, title: DELIVERY_TILE_TITLE, desc: DELIVERY_TILE_DESC },
  { icon: ShieldCheck, title: "Genuine products", desc: "100% authentic brands" },
  { icon: Clock, title: "Cash on delivery", desc: "Pay when it arrives" },
  { icon: Headset, title: "We're here to help", desc: "Call or WhatsApp 9801227448" },
];

// The stamp count on this page comes from loyalty_config (item 7, 2 Dec 2026). The page has no cookies/auth, so Next
// would freeze it at build time; revalidate keeps it within 5 minutes of an admin change.
export const revalidate = 300;

export default async function HomePage() {
  // Fetch data server-side - parallel fetching for performance
  const [{ stampsRequired }, trendingProducts, skinCareProducts, hairCareProducts, nailProducts] = await Promise.all([
    getLoyaltyProgramConfig(),
    fetchTrendingProducts().catch(() => []),
    fetchProductsByCategory("skincare", 10).catch(() => []),
    fetchProductsByCategory("hair-care", 10).catch(() => []),
    fetchProductsByCategory("nail-manicure", 10).catch(() => []),
  ]);

  // Helper to convert CategoryProduct to TrendingProduct format for ProductSection
  const toTrendingFormat = (products: CategoryProduct[]) =>
    products.map((p) => ({
      product_id: p.id,
      name: p.name,
      slug: p.slug,
      trend_score: 0,
      source: "active" as const,
      min_price: p.price,
      compare_at_price: p.compare_at_price,
      image_url: p.image_url,
      average_rating: 0,
      is_featured: p.is_featured,
    }));

  return (
    <main className="min-h-screen bg-background pb-4">
      {/* Real <h1> for the page (QA W-07). The visual headline lives in the banner carousel below. */}
      <h1 className="sr-only">KB Stylish — fashion, beauty products and stylist bookings in Nepal</h1>

      {/* Hero: banner carousel + app card (desktop) */}
      <section aria-label="Offers" className="mx-auto max-w-7xl px-3 pt-3 sm:px-4 sm:pt-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <div className="lg:col-span-3">
            <Suspense fallback={<Skeleton className="aspect-[9/5] rounded-2xl sm:aspect-[3/1]" />}>
              <HeroBanner />
            </Suspense>
            <OfferPopup />
          </div>
          <div className="hidden lg:block">
            <AppCard className="h-full" />
          </div>
        </div>
      </section>

      {/* Category rail */}
      <section aria-label="Categories" className="mx-auto mt-4 max-w-7xl px-3 sm:px-4 md:mt-5">
        <div className="rounded-2xl bg-white p-3 shadow-sm md:p-4">
          <Suspense fallback={<Skeleton className="h-24" />}>
            <CategoryStrip />
          </Suspense>
        </div>
      </section>

      {/* Trust strip (delivery rule from the single constant) */}
      <section aria-label="Why KB Stylish" className="mx-auto mt-4 max-w-7xl px-3 sm:px-4">
        <ul className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">
          {valueProps.map((prop) => (
            <li key={prop.title} className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-brand-blue md:h-11 md:w-11">
                <prop.icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold leading-tight text-foreground md:text-sm">{prop.title}</span>
                <span className="mt-0.5 block text-[11px] leading-tight text-muted-foreground md:text-xs">{prop.desc}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Trending */}
      <section aria-label="Trending products" className="mx-auto mt-5 max-w-7xl px-3 sm:px-4">
        <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
          <ProductSection
            title="Trending Products"
            subtitle="Most popular items this week"
            products={trendingProducts}
            viewAllLink="/shop?sort=trending"
          />
        </Suspense>
      </section>

      {/* Book a stylist promo block */}
      <section aria-label="Book a stylist" className="mx-auto mt-5 max-w-7xl px-3 sm:px-4">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary to-[#12468f] p-5 text-white md:p-8">
          <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 h-44 w-44 rounded-full bg-gold/20 blur-2xl" />
          <div className="relative grid items-center gap-5 md:grid-cols-[1fr_auto]">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gold px-3 py-1 text-xs font-bold text-[#2b2200]">
                <Scissors className="h-3.5 w-3.5" /> Salon services
              </span>
              <h2 className="mt-3 text-2xl font-bold md:text-3xl">Book a professional stylist</h2>
              <p className="mt-2 max-w-xl text-sm text-white/85 md:text-base">
                Pick a service, a stylist and a time that suits you. Haircuts, facials, colour, grooming and more at the
                KB Stylish branch you choose.
              </p>
            </div>
            <Link
              href="/book-a-stylist"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gold px-7 text-base font-semibold text-[#2b2200] shadow transition hover:bg-[#ffd633]"
            >
              <CalendarCheck className="h-5 w-5" />
              Book now
              <ChevronRight className="h-5 w-5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Category sections (dynamic from DB) */}
      {skinCareProducts.length > 0 && (
        <section aria-label="Skincare" className="mx-auto mt-5 max-w-7xl px-3 sm:px-4">
          <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
            <ProductSection
              title="Skincare & Facial Treatments"
              subtitle="Professional-grade skincare products"
              products={toTrendingFormat(skinCareProducts)}
              viewAllLink="/shop?category=skincare"
            />
          </Suspense>
        </section>
      )}

      {hairCareProducts.length > 0 && (
        <section aria-label="Hair care" className="mx-auto mt-5 max-w-7xl px-3 sm:px-4">
          <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
            <ProductSection
              title="Hair Care Essentials"
              subtitle="Shampoos, conditioners & treatments"
              products={toTrendingFormat(hairCareProducts)}
              viewAllLink="/shop?category=hair-care"
            />
          </Suspense>
        </section>
      )}

      {nailProducts.length > 0 && (
        <section aria-label="Nail and manicure" className="mx-auto mt-5 max-w-7xl px-3 sm:px-4">
          <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
            <ProductSection
              title="Nail & Manicure"
              subtitle="Gel polish, acrylics & nail tools"
              products={toTrendingFormat(nailProducts)}
              viewAllLink="/shop?category=nail-manicure"
            />
          </Suspense>
        </section>
      )}

      {/* Loyalty teaser + app card (phone/tablet; desktop shows the app card beside the hero) */}
      <section aria-label="Rewards and app" className="mx-auto mt-5 max-w-7xl px-3 sm:px-4">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1">
          <div className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm md:p-5">
            <div className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-gold-dark" />
              <h2 className="text-lg font-bold text-foreground">KB Rewards</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              Scan the QR at any KB Stylish salon to get your first loyalty stamp free. Collect {stampsRequired} stamps
              and your next stylist booking is on us.
            </p>
            <LoyaltyCard value={1} goal={stampsRequired} unit="stamps" tierName="First stamp free" />
          </div>
          <AppCard className="lg:hidden" />
        </div>
      </section>

      {/* Item 14 (2 Dec 2026): ONE "Didn't find it?" block. It used to be two copies (one lg-only inside the rewards grid,
          one lg:hidden) with a plain /support link. Now: one clear ask, three ways to act, each one working. */}
      <section aria-labelledby="not-found-h" className="mx-auto mt-5 max-w-7xl px-3 sm:px-4">
        <NotFoundBlock />
      </section>
    </main>
  );
}

const SUPPORT_PHONE_TEL = "tel:+9779801227448";
const WHATSAPP_REQUEST_URL =
  "https://wa.me/9779801227448?text=" +
  encodeURIComponent("Hello KB Stylish, I could not find this product on your website: ");

/** "Didn't find what you were looking for?" — dark navy + gold like the booking promo. Buttons are 48px tall for thumbs. */
function NotFoundBlock() {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-[#12468f] p-5 text-white md:p-8">
      <div aria-hidden="true" className="pointer-events-none absolute -left-10 -bottom-10 h-40 w-40 rounded-full bg-gold/15 blur-2xl" />
      <div className="relative grid gap-5 md:grid-cols-[1fr_auto] md:items-center">
        <div className="min-w-0">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gold text-[#2b2200]">
            <SearchX className="h-5 w-5" />
          </span>
          <h2 id="not-found-h" className="mt-3 text-xl font-bold md:text-2xl">
            Didn&apos;t find what you were looking for?
          </h2>
          <p className="mt-2 max-w-xl text-sm text-white/85 md:text-base">
            Tell us the product, brand or shade you want. We&apos;ll try to get it for you and reply within 24 hours.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row md:flex-col lg:flex-row">
          <Link
            href="/support?topic=product"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gold px-6 text-base font-semibold text-[#2b2200] shadow transition hover:bg-[#ffd633]"
          >
            Request a product
            <ChevronRight className="h-5 w-5" />
          </Link>
          <a
            href={WHATSAPP_REQUEST_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 text-base font-semibold text-white transition hover:bg-[#128C7E]"
          >
            <MessageCircle className="h-5 w-5" /> WhatsApp us
          </a>
          <a
            href={SUPPORT_PHONE_TEL}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/40 px-6 text-base font-semibold text-white transition hover:bg-white/10"
          >
            <Phone className="h-5 w-5" /> Call 9801227448
          </a>
        </div>
      </div>
    </div>
  );
}

/** Google Play app card. QA W-11 (2026-11-30): the Android app is live (com.kbstylish.mobile); iOS is not planned. */
function AppCard({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex flex-col justify-between rounded-2xl bg-gradient-to-br from-primary to-[#12468f] p-5 text-white shadow-sm ${className}`}
    >
      <div>
        <div className="flex items-center gap-2">
          <Smartphone className="h-6 w-6 text-gold" />
          <span className="text-sm font-semibold text-gold">KB Stylish app</span>
        </div>
        <h2 className="mt-2 text-xl font-bold">Get the KB Stylish app</h2>
        <p className="mt-2 text-sm text-white/85">
          Book stylists, collect rewards and track your orders from your phone.
        </p>
      </div>
      <a
        href="https://play.google.com/store/apps/details?id=com.kbstylish.mobile"
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 block rounded-xl bg-white px-4 py-3 text-center shadow-md transition-colors hover:bg-gray-100"
      >
        <span className="block text-base font-bold text-primary">Get it on Google Play</span>
        <span className="block text-xs text-muted-foreground">Available for Android</span>
      </a>
    </div>
  );
}
