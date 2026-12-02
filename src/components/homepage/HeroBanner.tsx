'use client';

import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Carousel } from "@/components/ui/carousel";

// Campaign slides show the client's designed poster WHOLE (object-contain, right side)
// on a matching brand gradient - never as a cropped/faded background, so the poster's
// own text stays readable on every screen size.
// EVERY slide must carry a client poster. Stock-photo slides were removed 2026-07-31 -
// if a new slide has no artwork, don't add it, add the artwork first.
const banners = [
  {
    id: 5,
    title: "Unlock Your Winter Glow",
    subtitle: "Herbal Gold 5-Step Facial at Rs 999 — FREE Haircut & Beard Trim",
    cta: "Book Your Glow",
    href: "/book-a-stylist",
    bgColor: "from-[#0d2440] via-[#1e3a5f] to-[#2a5b8f]",
    poster: "/banners/winter-glow-offer.jpeg",
  },
  {
    id: 6,
    title: "Get Groomed Look",
    subtitle: "Metallic Silver Colour at only Rs 1,200 — Limited Time Offer",
    cta: "Book a Stylist",
    href: "/book-a-stylist",
    bgColor: "from-[#132f66] to-[#2151a1]",
    poster: "/banners/groomed-look-offer.jpeg",
  },
  {
    id: 7,
    title: "The Weekly Confidence Reset",
    subtitle: "Fresh Haircut. Fresh Mindset. Fresh Week.",
    cta: "Book a Stylist",
    href: "/book-a-stylist",
    bgColor: "from-[#0b3a8f] to-[#062a6b]",
    poster: "/banners/weekly-confidence-reset.jpeg",
  },
  {
    id: 8,
    title: "Professional Grooming",
    subtitle: "Sharp cuts. Clean fades. Confident style.",
    cta: "Book Now",
    href: "/book-a-stylist",
    bgColor: "from-[#12121a] to-[#2a2418]",
    poster: "/banners/professional-grooming.jpeg",
  },
];

/**
 * Home hero: swipeable banner carousel (CSS scroll-snap, autoplay 5s, pauses on touch/hover).
 * Phone: 200px tall, poster at the right, copy at the left; the CTA is a 44px+ pill.
 */
export default function HeroBanner() {
  return (
    <Carousel autoplayMs={5000} label="Current offers" className="overflow-hidden rounded-2xl">
      {banners.map((banner, i) => (
        <div
          key={banner.id}
          className={`relative h-[200px] bg-gradient-to-r sm:h-[260px] lg:h-[320px] ${banner.bgColor}`}
        >
          <div className="absolute inset-y-2 right-2 sm:right-6 lg:right-10">
            <div className="relative h-full w-[130px] sm:w-[190px] lg:w-[230px]">
              <Image
                src={banner.poster}
                alt={`${banner.title} offer poster`}
                fill
                className="rounded object-contain object-right drop-shadow-xl"
                priority={i === 0}
                sizes="(max-width: 640px) 130px, 230px"
              />
            </div>
          </div>

          <div className="relative flex h-full items-center px-4 pb-6 pr-[145px] sm:px-10 sm:pr-[220px] lg:px-14 lg:pr-[280px]">
            <div className="max-w-lg">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-gold sm:text-xs">KB Stylish offer</p>
              <h2 className="mb-1.5 text-lg font-bold leading-tight text-white sm:mb-3 sm:text-3xl lg:text-4xl">
                {banner.title}
              </h2>
              <p className="mb-3 line-clamp-3 text-xs leading-snug text-white/90 sm:mb-5 sm:text-base lg:text-lg">
                {banner.subtitle}
              </p>
              <Link
                href={banner.href}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-gold px-5 text-sm font-semibold text-[#2b2200] shadow transition hover:bg-[#ffd633] sm:px-6 sm:text-base"
              >
                {banner.cta}
                <ChevronRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      ))}
    </Carousel>
  );
}
