'use client';

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Carousel } from "@/components/ui/carousel";
import { createClient } from "@/lib/supabase/client";
import { destinationHref, fetchHomeBanners } from "@/lib/homeContent";
import { HERO_BANNERS, type HeroBannerItem } from "./banners";

/**
 * Home hero: swipeable carousel (CSS scroll-snap, autoplay 5s, pauses on touch/hover). Each artwork
 * carries its own headline, so a slide is the whole image as one link: 9:5 on phones, the 3:1 web cut
 * from `sm` up. Never cropped, never faded.
 *
 * Slides come from home_banners (edited at /admin/home-content). No active row, or the database can't
 * be reached -> the bundled AI banner set, which also renders first so the hero never flashes empty.
 */
export default function HeroBanner() {
  const [banners, setBanners] = useState<HeroBannerItem[]>(HERO_BANNERS);

  useEffect(() => {
    let cancelled = false;
    fetchHomeBanners(createClient())
      .then((rows) => {
        if (cancelled || rows.length === 0) return;
        setBanners(
          rows.map((r) => ({
            id: r.id,
            mobile: r.image_url,
            desktop: r.image_url_desktop ?? r.image_url,
            label: r.label,
            href: destinationHref(r.action_route),
          })),
        );
      })
      .catch(() => {
        /* keep the bundled set */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Carousel autoplayMs={5000} label="KB Stylish highlights" className="overflow-hidden rounded-2xl">
      {banners.map((b, i) => (
        <Link key={b.id} href={b.href} aria-label={b.label} className="block bg-[var(--kb-brand-deep)]">
          <div className="relative aspect-[9/5] sm:hidden">
            <Image src={b.mobile} alt="" fill priority={i === 0} sizes="100vw" className="object-cover" />
          </div>
          <div className="relative hidden aspect-[3/1] sm:block">
            <Image src={b.desktop} alt="" fill priority={i === 0} sizes="(max-width: 1280px) 100vw, 1280px" className="object-cover" />
          </div>
        </Link>
      ))}
    </Carousel>
  );
}
