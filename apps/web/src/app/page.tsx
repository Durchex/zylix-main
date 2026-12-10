import { Container } from "@/components/ui/Container";
import { HeroBanner } from "@/components/home/HeroBanner";
import { CategoryGrid } from "@/components/home/CategoryGrid";
import { FlashSaleSection } from "@/components/home/FlashSaleSection";
import { DealsCountdownBanner } from "@/components/home/DealsCountdownBanner";
import { FeaturedProducts } from "@/components/home/FeaturedProducts";
import { CategorySections } from "@/components/home/CategorySections";
import { BlogTeaser } from "@/components/home/BlogTeaser";
import { LogoStrip } from "@/components/home/LogoStrip";
import { TrustBadges, WHY_CHOOSE_FEATURES } from "@/components/home/TrustBadges";
import { NewsletterBar } from "@/components/layout/NewsletterBar";
import { serverApiFetch } from "@/lib/server-api";

// Rebuilt at most every couple of minutes and served from Vercel's cache in
// between. It used to be rendered from scratch on every single visit, which
// meant a serverless function plus ~25 catalog lookups per visitor.
//
// The danger of caching is saving a broken page: if the catalog API is down
// when the page is rebuilt, the sections would render empty and that empty
// page would be served to everyone. CatalogGuard below makes the rebuild fail
// in that case instead, which makes Vercel keep serving the last good page.
export const revalidate = 300;

async function CatalogGuard() {
  // During `next build` the API may legitimately not be reachable yet.
  if (process.env.NEXT_PHASE === "phase-production-build") return null;
  const result = await serverApiFetch<{ categories: unknown[] }>("/categories", { tags: ["categories"] });
  if (result.status === "error") throw new Error("Catalog API unavailable; not caching an empty home page");
  return null;
}

const TRUSTED_BRANDS = [
  { name: "Hisense", src: "/brands/hisense.png" },
  { name: "TCL", src: "/brands/tcl.png" },
  { name: "Brühm", src: "/brands/bruhm.png" },
  { name: "Midea", src: "/brands/midea.png" },
  { name: "Firman", src: "/brands/firman.png" },
  { name: "Haier Thermocool", src: "/brands/haier-thermocool.png" },
  { name: "Skyrun", src: "/brands/skyrun.png" },
  { name: "Scanfrost", src: "/brands/scanfrost.png" },
];

export default function HomePage() {
  return (
    <>
      <CatalogGuard />
      <HeroBanner />

      <CategoryGrid />

      <FlashSaleSection />

      <DealsCountdownBanner />

      <FeaturedProducts />

      <CategorySections />

      <BlogTeaser />

      <Container>
        <TrustBadges title="Why Choose ZylixStore?" features={WHY_CHOOSE_FEATURES} layout="row" />

        <LogoStrip title="Top Brands" items={TRUSTED_BRANDS} bordered={false} />
      </Container>

      <NewsletterBar />
    </>
  );
}
