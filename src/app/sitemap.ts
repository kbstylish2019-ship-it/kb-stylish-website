import type { MetadataRoute } from "next";

const BASE = "https://www.kbstylish.com.np";

// Static public pages. Product URLs are discovered by crawling /shop (kept static so the sitemap never fails on a DB hiccup).
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return ["", "/shop", "/book-a-stylist", "/track-order", "/support", "/vendor/apply", "/auth/login"].map((p) => ({
    url: `${BASE}${p}`,
    lastModified: now,
    changeFrequency: p === "" || p === "/shop" ? "daily" : "weekly",
    priority: p === "" ? 1 : 0.7,
  }));
}
