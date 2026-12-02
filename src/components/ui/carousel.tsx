"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Swipeable carousel on native CSS scroll-snap (embla is not installed; no `npm install` allowed in this change).
 * Touch swipe works natively, arrows show from `md` up, dots are 44px tap targets, autoplay pauses on hover/touch/focus
 * and when the user prefers reduced motion. Slides are the direct children.
 */
interface CarouselProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Milliseconds between slides; 0/undefined disables autoplay. */
  autoplayMs?: number;
  showDots?: boolean;
  showArrows?: boolean;
  /** aria-label for the region, e.g. "Offers". */
  label?: string;
}

export function Carousel({
  autoplayMs = 0,
  showDots = true,
  showArrows = true,
  label = "Carousel",
  className,
  children,
  ...props
}: CarouselProps) {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const [index, setIndex] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const slides = React.Children.toArray(children);
  const count = slides.length;

  const goTo = React.useCallback(
    (i: number) => {
      const el = trackRef.current;
      if (!el || count === 0) return;
      const next = (i + count) % count;
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
      setIndex(next);
    },
    [count]
  );

  // Keep the dot in sync when the user swipes.
  const onScroll = React.useCallback(() => {
    const el = trackRef.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    setIndex((prev) => (prev === i ? prev : i));
  }, []);

  React.useEffect(() => {
    if (!autoplayMs || paused || count < 2) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => goTo(index + 1), autoplayMs);
    return () => clearInterval(t);
  }, [autoplayMs, paused, count, index, goTo]);

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      className={cn("group relative", className)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      {...props}
    >
      <div
        ref={trackRef}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth rounded-[inherit] [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((slide, i) => (
          <div
            key={i}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}`}
            className="w-full shrink-0 snap-center"
          >
            {slide}
          </div>
        ))}
      </div>

      {showArrows && count > 1 && (
        <>
          <button
            type="button"
            onClick={() => goTo(index - 1)}
            aria-label="Previous slide"
            className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-primary shadow-md transition hover:bg-white md:flex"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => goTo(index + 1)}
            aria-label="Next slide"
            className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-primary shadow-md transition hover:bg-white md:flex"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      )}

      {showDots && count > 1 && (
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-center">
          {slides.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Go to slide ${i + 1}`}
              aria-current={i === index}
              className="flex h-11 w-7 items-center justify-center"
            >
              <span
                className={cn(
                  "h-2 rounded-full bg-white/60 shadow-sm transition-all",
                  i === index ? "w-6 bg-white" : "w-2"
                )}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
