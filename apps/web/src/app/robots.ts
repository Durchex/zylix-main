import type { MetadataRoute } from "next";

/**
 * Tells search engines and well-behaved bots what to leave alone.
 *
 * Every filter, sort, page and search combination on a shop page is a distinct
 * URL that runs a serverless function. A crawler that follows them all can
 * request tens of thousands of pages that are never going to rank, and every
 * one is billed. Keeping crawlers on the real catalog (home, categories,
 * products) removes that whole class of traffic.
 */
export default function robots(): MetadataRoute.Robots {
  const base = process.env.APP_URL ?? "https://www.zylixstore.online";
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/shop", "/products/", "/blog"],
        disallow: [
          "/api/",
          "/admin",
          "/account",
          "/auth/",
          "/cart",
          "/checkout",
          "/wishlist",
          "/compare",
          "/search",
          // Filtered / sorted / paginated variants of the listing pages.
          "/*?*sort=",
          "/*?*brand=",
          "/*?*minPrice=",
          "/*?*maxPrice=",
          "/*?*availability=",
          "/*?*page=",
          "/*?*featured=",
          "/*?*category=",
        ],
        crawlDelay: 5,
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
