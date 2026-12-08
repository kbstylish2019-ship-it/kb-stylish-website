'use client';

import { useEffect, useState } from "react";
import Image from "next/image";
import Logo from "@/components/brand/Logo";
import Link from "next/link";
import { X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { destinationHref, fetchHomePopup } from "@/lib/homeContent";
import { OFFER_POPUP, POPUP_KEY, todayKey } from "./banners";

/** What the popup draws: the admin's row (home_popup) or, when the database can't be reached, the bundled artwork. */
type PopupView =
  | { kind: "row"; title: string; body: string; cta: string; image: string | null; href: string }
  | { kind: "artwork"; image: string; label: string; href: string };

/**
 * Once-a-day offer popup on the home page (same rule as the mobile app): shown on the first visit
 * of the calendar day, the date is kept in localStorage. Escape, the backdrop, X and "Not today"
 * close it. Storage blocked (private mode) -> never shown, rather than shown on every visit.
 *
 * Content comes from home_popup, edited at /admin/home-content. No active row -> no popup (and the day
 * is not used up). Database unreachable -> the bundled seasonal artwork, so an outage changes nothing.
 */
export default function OfferPopup() {
  const [view, setView] = useState<PopupView | null>(null);

  useEffect(() => {
    let cancelled = false;
    try {
      if (localStorage.getItem(POPUP_KEY) === todayKey()) return;
    } catch {
      return; /* storage unavailable: skip */
    }
    const show = (v: PopupView) => {
      if (cancelled) return;
      try {
        localStorage.setItem(POPUP_KEY, todayKey());
      } catch {
        return;
      }
      setView(v);
    };
    fetchHomePopup(createClient())
      .then((row) => {
        if (!row) return;
        show({ kind: "row", title: row.title, body: row.body, cta: row.cta_text, image: row.image_url, href: destinationHref(row.action_route) });
      })
      .catch(() => show({ kind: "artwork", image: OFFER_POPUP.image, label: OFFER_POPUP.label, href: OFFER_POPUP.href }));
    return () => {
      cancelled = true;
    };
  }, []);

  const open = view !== null;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setView(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!view) return null;
  const close = () => setView(null);
  const cta = view.kind === "row" ? view.cta : "Book now";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5"
      onClick={close}
      data-testid="offer-popup"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={view.kind === "row" ? view.title : view.label}
        className="relative w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-label="Close"
          onClick={close}
          className="absolute right-2 top-2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70"
        >
          <X className="h-5 w-5" />
        </button>

        {view.kind === "artwork" ? (
          <div className="relative aspect-square">
            <Image src={view.image} alt="" fill sizes="384px" className="object-cover" priority />
          </div>
        ) : (
          <>
            {view.image ? (
              <div className="relative aspect-[4/3] bg-[var(--kb-brand-deep)]">
                <Image src={view.image} alt="" fill sizes="384px" className="object-cover" priority />
              </div>
            ) : (
              <div className="flex h-24 items-center justify-center bg-gradient-to-br from-[var(--kb-brand-deep)] to-[var(--kb-brand-blue)]">
                <Logo tone="dark" height={40} />
              </div>
            )}
            <div className="px-5 pb-1 pt-4 text-center">
              <h2 className="text-xl font-bold text-ink">{view.title}</h2>
              {view.body ? <p className="mt-2 text-sm leading-relaxed text-ink-muted">{view.body}</p> : null}
            </div>
          </>
        )}

        <div className="flex gap-2 p-3">
          <button
            type="button"
            onClick={close}
            className="min-h-11 flex-1 rounded-full border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Not today
          </button>
          <Link
            href={view.href}
            onClick={close}
            className="flex min-h-11 flex-1 items-center justify-center rounded-full bg-[var(--kb-brand-blue)] text-sm font-semibold text-white hover:bg-brand-blue-dark"
          >
            {cta}
          </Link>
        </div>
      </div>
    </div>
  );
}
