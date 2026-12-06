// Admin-editable home popup + banner carousel (tables home_popup / home_banners, 6 Dec 2026).
// The website and the mobile app read the same rows. action_route is a destination KEY, never a path,
// because the two clients route differently; the app keeps its own map in src/lib/api/homeContent.ts.
import type { SupabaseClient } from "@supabase/supabase-js";

export const HOME_DESTINATIONS = {
  book: { label: "Book a stylist", href: "/book-a-stylist" },
  shop: { label: "Shop", href: "/shop" },
  rewards: { label: "Rewards", href: "/profile" },
  appointments: { label: "My appointments", href: "/bookings" },
} as const;

export type HomeDestination = keyof typeof HOME_DESTINATIONS;
export const DESTINATION_KEYS = Object.keys(HOME_DESTINATIONS) as HomeDestination[];

export function destinationHref(key: string | null | undefined): string {
  return HOME_DESTINATIONS[key as HomeDestination]?.href ?? HOME_DESTINATIONS.book.href;
}

export interface HomePopupRow {
  id: string;
  title: string;
  body: string;
  cta_text: string;
  image_url: string | null;
  action_route: HomeDestination;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  updated_at: string;
}

export interface HomeBannerRow {
  id: string;
  image_url: string;
  image_url_desktop: string | null;
  label: string;
  action_route: HomeDestination;
  sort_order: number;
  is_active: boolean;
}

export const POPUP_COLUMNS = "id,title,body,cta_text,image_url,action_route,is_active,starts_at,ends_at,updated_at";
export const BANNER_COLUMNS = "id,image_url,image_url_desktop,label,action_route,sort_order,is_active";

/**
 * The popup customers should see now, or null when none is active. RLS already hides inactive rows and
 * rows outside their date window for the public, so the newest visible row wins. Throws on network or
 * query errors so the caller can fall back to the bundled popup.
 */
export async function fetchHomePopup(supabase: SupabaseClient): Promise<HomePopupRow | null> {
  const { data, error } = await supabase
    .from("home_popup")
    .select(POPUP_COLUMNS)
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1);
  if (error) throw error;
  return (data?.[0] as HomePopupRow | undefined) ?? null;
}

/** Active banners in display order. Empty -> the caller keeps its bundled banner set. */
export async function fetchHomeBanners(supabase: SupabaseClient): Promise<HomeBannerRow[]> {
  const { data, error } = await supabase
    .from("home_banners")
    .select(BANNER_COLUMNS)
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []) as HomeBannerRow[];
}

export const HOME_MEDIA_BUCKET = "home-media";
export const HOME_MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const HOME_MEDIA_MAX_BYTES = 5 * 1024 * 1024;

/** Returns an error message for a file the bucket would refuse, or null when it is fine. */
export function checkHomeMedia(file: File): string | null {
  if (!HOME_MEDIA_TYPES.includes(file.type)) return "Use a JPG, PNG or WebP image.";
  if (file.size > HOME_MEDIA_MAX_BYTES) return "Image must be 5 MB or smaller.";
  return null;
}

/** Uploads to the public home-media bucket (admin-only writes, enforced by storage RLS); returns the public URL. */
export async function uploadHomeMedia(supabase: SupabaseClient, file: File, folder: "popup" | "banners"): Promise<string> {
  const bad = checkHomeMedia(file);
  if (bad) throw new Error(bad);
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(HOME_MEDIA_BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw error;
  return supabase.storage.from(HOME_MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}
