import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/vendor/", "/stylist/", "/api/", "/checkout", "/profile"] }],
    sitemap: "https://www.kbstylish.com.np/sitemap.xml",
  };
}
