import type { Metadata } from "next";

// Metadata for a client-component page (QA W-07, 2026-11-30): a "use client" page.tsx cannot
// export metadata, so the title lives in this server layout.
export const metadata: Metadata = {
  title: "Set a new password",
  robots: { index: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
