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
} as const;

interface LogoProps {
  tone?: "light" | "dark";
  variant?: "wordmark" | "mark";
  /** Rendered height in px (width follows the file's aspect ratio). */
  height?: number;
  className?: string;
  priority?: boolean;
}

export default function Logo({ tone = "light", variant = "wordmark", height = 36, className, priority }: LogoProps) {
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

  // Both wordmark files are ~4.14:1 (2400x580 and 13588x3287).
  const width = Math.round(height * 4.14);
  return (
    <Image
      src={tone === "dark" ? LOGO_SRC.dark : LOGO_SRC.light}
      alt="KB Stylish"
      width={width}
      height={height}
      priority={priority}
      sizes={`${width}px`}
      className={cn("shrink-0 object-contain", className)}
      style={{ height, width }}
    />
  );
}
