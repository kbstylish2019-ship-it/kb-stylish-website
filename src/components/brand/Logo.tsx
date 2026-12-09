import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * The ONE place the KB Stylish logo is rendered (2 Dec 2026, DESIGN-SYSTEM.md "Logo").
 *
 * The old /kbStylishlogo.png has a WHITE "KB", so on any light surface the name was invisible. Pick the file by
 * the surface it sits on - never show the white-KB file on white:
 *   tone="light" (default)  -> /brand/kb-logo-on-light.png  (navy KB, dark-gold "stylish") for white / light surfaces
 *   tone="dark"             -> /brand/kb-logo-on-dark.png   (original, white KB) ONLY on navy/dark surfaces
 *   variant="mark"          -> /brand/kb-mark.png           (square mark) for avatars, favicon-style spots, QR centres
 */
export const LOGO_SRC = {
  light: "/brand/kb-logo-on-light.png",
  dark: "/brand/kb-logo-on-dark.png",
  mark: "/brand/kb-mark.png",
  badge: "/brand/kb-badge.png",
} as const;

interface LogoProps {
  tone?: "light" | "dark";
  variant?: "wordmark" | "mark" | "badge";
  /** "stacked": serif "KB" over spaced "STYLISH" between hairlines (client mockup, 9 Dec 2026, centred header). */
  layout?: "inline" | "stacked";
  /** Rendered height in px (width follows the file's aspect ratio). */
  height?: number;
  className?: string;
  priority?: boolean;
}

export default function Logo({
  tone = "light",
  variant = "wordmark",
  layout = "inline",
  height = 36,
  className,
  priority,
}: LogoProps) {
  if (variant === "mark") {
    return (
      <Image
        src={LOGO_SRC.mark}
        alt="KB Stylish"
        width={height}
        height={height}
        priority={priority}
        className={cn("shrink-0 object-contain", className)}
        style={{ height, width: height }}
      />
    );
  }

  if (variant === "badge") {
    return (
      <Image
        src={LOGO_SRC.badge}
        alt="KB Stylish"
        width={height}
        height={height}
        priority={priority}
        className={cn("shrink-0 rounded-full", tone === "dark" && "ring-2 ring-white", className)}
        style={{ height, width: height }}
      />
    );
  }

  if (layout === "stacked") {
    const ink = tone === "dark" ? "text-white" : "text-brand";
    const line = tone === "dark" ? "bg-white/60" : "bg-brand/50";
    return (
      <span className={cn("inline-flex shrink-0 items-center", className)} style={{ gap: Math.round(height * 0.22) }}>
        <Image
          src={LOGO_SRC.badge}
          alt=""
          width={height}
          height={height}
          priority={priority}
          className={cn("shrink-0 rounded-full", tone === "dark" && "ring-2 ring-white")}
          style={{ height, width: height }}
        />
        <span className={cn("flex flex-col items-center leading-none", ink)}>
          <span className="font-serif font-bold tracking-wide" style={{ fontSize: Math.round(height * 0.6) }}>
            KB
          </span>
          <span className="mt-0.5 flex items-center gap-1" style={{ fontSize: Math.max(8, Math.round(height * 0.22)) }}>
            <span className={cn("h-px w-2.5", line)} />
            <span className="font-medium uppercase tracking-[0.28em]">Stylish</span>
            <span className={cn("h-px w-2.5", line)} />
          </span>
        </span>
      </span>
    );
  }

  // Lockup (8 Dec 2026, client pick): the scissors on a logo-blue circle + the name set as live text. Text stays
  // sharp at any size; the old wordmark PNGs had a hairline "stylish" that vanished below ~40px tall.
  return (
    <span className={cn("inline-flex shrink-0 items-center", className)} style={{ gap: Math.round(height * 0.28) }}>
      <Image
        src={LOGO_SRC.badge}
        alt=""
        width={height}
        height={height}
        priority={priority}
        className={cn("shrink-0 rounded-full", tone === "dark" && "ring-2 ring-white/70")}
        style={{ height, width: height }}
      />
      <span
        className={cn("whitespace-nowrap font-bold leading-none tracking-tight", tone === "dark" ? "text-white" : "text-brand")}
        style={{ fontSize: Math.round(height * 0.6) }}
      >
        KB Stylish
      </span>
    </span>
  );
}
