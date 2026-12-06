'use client';

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import { OFFER_POPUP, POPUP_KEY, todayKey } from "./banners";

/**
 * Once-a-day offer popup on the home page (same rule as the mobile app): shown on the first visit
 * of the calendar day, the date is kept in localStorage. Escape, the backdrop, X and "Not today"
 * close it. Storage blocked (private mode) -> never shown, rather than shown on every visit.
 */
export default function OfferPopup() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const today = todayKey();
      if (localStorage.getItem(POPUP_KEY) === today) return;
      localStorage.setItem(POPUP_KEY, today);
      setOpen(true);
    } catch {
      /* storage unavailable: skip */
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5"
      onClick={() => setOpen(false)}
      data-testid="offer-popup"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={OFFER_POPUP.label}
        className="relative w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-label="Close"
          onClick={() => setOpen(false)}
          className="absolute right-2 top-2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70"
        >
          <X className="h-5 w-5" />
        </button>
        <div className="relative aspect-square">
          <Image src={OFFER_POPUP.image} alt="" fill sizes="384px" className="object-cover" priority />
        </div>
        <div className="flex gap-2 p-3">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="min-h-11 flex-1 rounded-full border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Not today
          </button>
          <Link
            href={OFFER_POPUP.href}
            onClick={() => setOpen(false)}
            className="flex min-h-11 flex-1 items-center justify-center rounded-full bg-[#1E73BE] text-sm font-semibold text-white hover:bg-[#1863a6]"
          >
            Book now
          </Link>
        </div>
      </div>
    </div>
  );
}
