'use client';

import Image from "next/image";
import Link from "next/link";
import { Carousel } from "@/components/ui/carousel";
import { HERO_BANNERS } from "./banners";

/**
 * Home hero: swipeable carousel of the client's AI banner set (CSS scroll-snap, autoplay 5s,
 * pauses on touch/hover). Each artwork carries its own headline, so a slide is the whole image
 * as one link: 9:5 on phones, the 3:1 web cut from `sm` up. Never cropped, never faded.
 */
export default function HeroBanner() {
  return (
    <Carousel autoplayMs={5000} label="KB Stylish highlights" className="overflow-hidden rounded-2xl">
      {HERO_BANNERS.map((b, i) => (
        <Link key={b.id} href={b.href} aria-label={b.label} className="block bg-[#0d2440]">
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
