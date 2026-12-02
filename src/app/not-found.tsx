import Link from "next/link";
import type { Metadata } from "next";
import Logo from "@/components/brand/Logo";

// QA W-12 (2026-11-30): 404s used to show Next's bare "404 | This page could not be found."
// with no way forward.
export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[50vh] max-w-xl items-center justify-center px-4 py-16">
      <div className="w-full rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex justify-center">
          <Logo tone="light" height={36} />
        </div>
        <p className="text-sm font-semibold text-brand-blue">404</p>
        <h1 className="mt-1 text-2xl font-semibold text-gray-900">We can&apos;t find that page</h1>
        <p className="mt-2 text-sm text-gray-600">
          The link may be old or mistyped. Here are some places to go instead.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/shop"
            className="inline-flex min-h-11 items-center rounded-[10px] bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Shop products
          </Link>
          <Link
            href="/book-a-stylist"
            className="inline-flex min-h-11 items-center rounded-[10px] border-2 border-primary px-5 text-sm font-semibold text-primary transition-colors hover:bg-secondary"
          >
            Book a stylist
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-[10px] px-5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-100"
          >
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
