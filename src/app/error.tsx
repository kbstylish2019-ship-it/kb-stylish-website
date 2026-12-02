"use client";

import { useEffect } from "react";
import Link from "next/link";

/**
 * Segment error boundary (QA W-12, 2026-11-30). Before this, any server-render exception under
 * a page (e.g. the backend being down while rendering /shop) fell through to global-error,
 * which replaces the entire layout. This keeps the header/footer and offers Retry.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Keep failures visible in the console / Sentry instrumentation.
    console.error("[route error]", error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[50vh] max-w-xl items-center justify-center px-4 py-16">
      <div role="alert" className="w-full rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M12 9v4m0 4h.01M12 3a9 9 0 100 18 9 9 0 000-18z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <h1 className="text-xl font-semibold text-gray-900">Something went wrong</h1>
        <p className="mt-2 text-sm text-gray-600">
          We couldn&apos;t load this page. This is usually temporary &mdash; please try again.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-11 items-center rounded-[10px] bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Retry
          </button>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-[10px] border-2 border-primary px-5 text-sm font-semibold text-primary transition-colors hover:bg-secondary"
          >
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}
