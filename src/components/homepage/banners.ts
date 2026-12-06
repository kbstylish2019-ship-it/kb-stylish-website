// Home banners: the client's AI-generated graphics (zip "kb grpaics/ai"), same set as the mobile app.
// Real-photo posters were removed on 6 Dec 2026 at the owner's request: only the AI set is allowed,
// and only slides that show no recognisable face. Any price on a slide is printed in the client's
// artwork, never added in code.
export interface HeroBannerItem {
  id: string;
  /** 3:1 web-desktop cut (2400x800). */
  desktop: string;
  /** 9:5 app-slider cut (1080x600), used on phones. */
  mobile: string;
  /** Link label for screen readers. Descriptive only. */
  label: string;
  href: string;
}

const B = "/banners/ai";

export const HERO_BANNERS: HeroBannerItem[] = [
  { id: "brand", desktop: `${B}/1-brand-hero-desktop.jpg`, mobile: `${B}/1-brand-hero-mobile.jpg`, label: "Look sharp, feel confident. Book a stylist", href: "/book-a-stylist" },
  { id: "hygienic", desktop: `${B}/2-hygienic-desktop.jpg`, mobile: `${B}/2-hygienic-mobile.jpg`, label: "Friendly, hygienic, truly affordable. Book a stylist", href: "/book-a-stylist" },
  { id: "shop", desktop: `${B}/6-shop-products-desktop.jpg`, mobile: `${B}/6-shop-products-mobile.jpg`, label: "Salon care, now at home. Shop products", href: "/shop" },
];

/** The seasonal offer graphic, shown at most once a day in the home popup. */
export const OFFER_POPUP = {
  id: "seasonal-wedding",
  image: `${B}/4-seasonal-wedding-square.jpg`,
  label: "Glow up before the big day. Seasonal offer",
  href: "/book-a-stylist",
};

export const POPUP_KEY = "kb_home_popup_last";

/** Local calendar day, e.g. 2026-12-06. */
export function todayKey(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
