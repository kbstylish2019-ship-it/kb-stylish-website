"use client";

import React from "react";

/**
 * Last-resort error boundary: it REPLACES the root layout, so globals.css / Tailwind classes and
 * CSS variables from the layout are not guaranteed to be present. QA W-12 (2026-11-30): the old
 * card used `bg-white/5 border-white/10` (white-on-white, practically invisible) and var(--kb-*)
 * colours. Everything here is inline-styled with literal colours so it is readable regardless.
 * Plain <a> instead of next/link: the router may be the thing that broke.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const isDev = process.env.NODE_ENV !== "production";
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          background: "#F5F5F5",
          color: "#1f2937",
          fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 16,
        }}
      >
        <div
          role="alert"
          aria-live="assertive"
          style={{
            width: "100%",
            maxWidth: 480,
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: 16,
            boxShadow: "0 10px 25px rgba(0,0,0,0.08)",
            padding: 32,
            textAlign: "center",
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 12,
              background: "#1976D2",
              color: "#fff",
              fontWeight: 700,
              fontSize: 22,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 16px",
            }}
          >
            KB
          </div>
          <h2 style={{ fontSize: 20, fontWeight: 600, margin: "0 0 8px" }}>Something went wrong</h2>
          <p style={{ fontSize: 14, color: "#4b5563", margin: 0, lineHeight: 1.5 }}>
            We&rsquo;re sorry, an unexpected error occurred. You can try again or go back to the home page.
          </p>
          {isDev && error?.message ? (
            <p style={{ fontSize: 12, color: "#6b7280", marginTop: 12, wordBreak: "break-word" }}>{error.message}</p>
          ) : null}
          <div style={{ marginTop: 24, display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                background: "#1976D2",
                color: "#fff",
                border: 0,
                borderRadius: 8,
                padding: "10px 20px",
                fontSize: 14,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              style={{
                background: "#ffffff",
                color: "#1976D2",
                border: "1px solid #1976D2",
                borderRadius: 8,
                padding: "10px 20px",
                fontSize: 14,
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Back to home
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
