"use client";
import React from "react";
import Image from "next/image";
import { Star, Award, MapPin, Clock } from "lucide-react";
import type { Stylist } from "@/lib/types";

/** Files that never existed in /public: treat as "no photo" instead of rendering a broken image. */
const PLACEHOLDER_PATHS = ["/stylist-placeholder.jpg"];

/**
 * Stylist card for /book-a-stylist (2 Dec 2026 redesign): photo (or initial), name + title, rating, branch, a short
 * services preview with prices, and a full-width 44px+ "Book now" button.
 * Memoized to prevent unnecessary re-renders in stylist lists.
 */
const StylistCard = React.memo(function StylistCard({
  stylist,
  onBook,
  bookLabel = "Book",
}: {
  stylist: Stylist & { title?: string; services?: { name: string; duration: string; price: number }[] };
  onBook?: () => void;
  bookLabel?: string;
}) {
  const [imgFailed, setImgFailed] = React.useState(false);
  const hasPhoto = !!stylist.imageUrl && !PLACEHOLDER_PATHS.includes(stylist.imageUrl) && !imgFailed;
  const services = stylist.services?.slice(0, 3) ?? [];
  const extra = (stylist.services?.length ?? 0) - services.length;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-sm transition-shadow hover:shadow-md">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-secondary to-muted">
        {hasPhoto ? (
          <Image
            src={stylist.imageUrl as string}
            alt={stylist.name}
            fill
            className="object-cover"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="flex size-full items-center justify-center" aria-hidden="true">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-primary text-3xl font-bold text-white">
              {stylist.name?.charAt(0).toUpperCase() || "K"}
            </span>
          </div>
        )}

        {stylist.isFeatured && (
          <div className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-gold px-3 py-1.5 text-xs font-bold text-[#2b2200] shadow">
            <Award className="h-3.5 w-3.5" />
            <span>Featured</span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-foreground">{stylist.name}</h3>
            <p className="truncate text-sm text-muted-foreground">{stylist.title || stylist.specialty}</p>
            {stylist.location && (
              <p className="mt-1 flex items-center gap-1 truncate text-xs text-muted-foreground">
                <MapPin className="h-3 w-3 shrink-0" />
                {stylist.location.replace("KB Stylish_", "KB Stylish ")}
              </p>
            )}
          </div>
          {stylist.rating > 0 && (
            <div className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFF8DB] px-2 py-1 text-xs font-semibold text-gold-dark">
              <Star className="h-3.5 w-3.5 fill-gold text-gold" />
              <span>{stylist.rating.toFixed(1)}</span>
            </div>
          )}
        </div>

        {services.length > 0 && (
          <ul className="mt-3 space-y-1.5 border-t border-border pt-3 text-sm">
            {services.map((s) => (
              <li key={s.name} className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate text-foreground/90">
                  {s.name}
                  <span className="ml-1.5 inline-flex items-center gap-0.5 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {s.duration}
                  </span>
                </span>
                <span className="price shrink-0 text-primary">Rs. {s.price.toLocaleString("en-NP")}</span>
              </li>
            ))}
            {extra > 0 && <li className="text-xs text-muted-foreground">+{extra} more service{extra === 1 ? "" : "s"}</li>}
          </ul>
        )}

        {onBook && (
          <div className="mt-auto pt-4">
            <button
              type="button"
              onClick={onBook}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-[10px] bg-primary px-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              {bookLabel}
            </button>
          </div>
        )}
      </div>
    </article>
  );
});

export default StylistCard;
