import Link from "@/components/ui/AppLink";
import { Button } from "@/components/ui/Button";
import { serverApiRequest } from "@/lib/server-api";
import Image from "next/image";
import { formatPrice } from "@/lib/utils";
import { OfferSlider } from "@/components/home/OfferSlider";
import type { SpecialOfferView } from "@/types/offer";
import type { CategorySummary, PaginatedResult, ProductSummary } from "@/types/product";

const HERO_POINTS = [
  {
    label: "Original Products",
    sub: "& Warranty",
    icon: (
      <path d="M10 2.5l6 2.5v4.5c0 3.9-2.6 7.4-6 8.5-3.4-1.1-6-4.6-6-8.5V5z" strokeLinejoin="round" />
    ),
  },
  {
    label: "Fast & Reliable",
    sub: "Delivery",
    icon: (
      <>
        <path d="M2 6h9v8H2zM11 8h4l3 3v3h-7z" strokeLinejoin="round" />
        <circle cx="5.5" cy="16" r="1.5" />
        <circle cx="14.5" cy="16" r="1.5" />
      </>
    ),
  },
  {
    label: "Secure",
    sub: "Payments",
    icon: (
      <>
        <rect x="2.5" y="5" width="15" height="10" rx="2" />
        <path d="M2.5 8.5h15" />
      </>
    ),
  },
];

/**
 * Home hero: category list on the left, headline in the middle, and real
 * product photos from the catalog on the right.
 */
export async function HeroBanner() {
  const result = await serverApiRequest<{ categories: CategorySummary[] }>("/categories", {
    tags: ["categories"],
  });
  const categories = (result?.categories ?? []).filter((c) => !c.parentId);

  const offerResult = await serverApiRequest<{ offers: SpecialOfferView[] }>("/offers", {
    revalidate: 120,
    tags: ["offers"],
  });
  const offers = offerResult?.offers ?? [];

  // Real catalog photos replace the old drawn silhouettes: up to three
  // products with images, each from a different category so the hero shows range.
  const catalog = offers.length
    ? null
    : await serverApiRequest<PaginatedResult<ProductSummary>>("/products?pageSize=12", {
        tags: ["products"],
      });
  const seen = new Set<string>();
  const spotlight = (catalog?.items ?? [])
    .filter((p) => p.primaryImage && !seen.has(p.category.slug) && seen.add(p.category.slug))
    .slice(0, 3);

  return (
    <div className="mx-auto grid w-full max-w-[1600px] gap-3 px-3 pt-3 sm:px-6 sm:pt-4 lg:grid-cols-[230px_1fr] lg:px-8">
      {/* Marketplace-style category list: every top-level category is one click away. */}
      <nav aria-label="Shop by category" className="hidden overflow-hidden rounded-xl border border-neutral-200 bg-white dark:border-surface-800 dark:bg-surface-900 lg:block">
        <ul className="py-1">
          {categories.slice(0, 11).map((category) => (
            <li key={category.id}>
              <Link
                href={`/shop/${category.slug}`}
                className="flex items-center justify-between px-4 py-2.5 text-sm font-medium text-ink-900 transition-colors hover:bg-brand-50 hover:text-brand-700 dark:text-neutral-100 dark:hover:bg-surface-800"
              >
                {category.name}
                <span aria-hidden="true" className="text-neutral-400">›</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    {offers.length > 0 ? (
      <div className="min-w-0">
        <h1 className="sr-only">ZylixStore — Electronics, appliances and special offers in Nigeria</h1>
        <OfferSlider offers={offers} />
      </div>
    ) : (
    <section className="relative overflow-hidden rounded-xl bg-gradient-brand">
      <div className="grid w-full items-center gap-5 px-4 py-5 sm:gap-8 sm:px-6 sm:py-10 lg:grid-cols-2 lg:gap-4 lg:px-10 lg:py-12">
        <div className="text-white">
          <span className="inline-flex rounded-full border border-white/30 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] sm:text-[11px] sm:tracking-[0.15em]">
            Premium Electronics Store
          </span>
          <h1 className="mt-3 max-w-xl text-2xl font-bold leading-tight tracking-tight sm:mt-4 sm:text-4xl lg:text-5xl">
            Top-Quality Electronics
            <br />
            <span className="text-accent-300">for a Smarter Home</span>
          </h1>
          <p className="mt-4 hidden max-w-lg text-sm text-white/85 sm:block sm:text-base">
            From stunning TVs to powerful home appliances, get the latest electronics at the best
            prices. Quality. Warranty. Fast Delivery.
          </p>

          <dl className="mt-6 hidden flex-wrap gap-x-6 gap-y-3 sm:flex">
            {HERO_POINTS.map((point) => (
              <div key={point.label} className="flex items-center gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15">
                  <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5">
                    {point.icon}
                  </svg>
                </span>
                <span className="text-xs leading-tight">
                  <dt className="font-semibold">{point.label}</dt>
                  <dd className="text-white/75">{point.sub}</dd>
                </span>
              </div>
            ))}
          </dl>

          <Link href="/shop" className="mt-4 inline-block sm:mt-7">
            <Button variant="cta" className="h-10 rounded-full px-5 sm:h-12 sm:px-6 sm:text-base">
              Shop Now
              <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 10h11M11 6l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Button>
          </Link>
        </div>

        {spotlight.length > 0 && (
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {spotlight.map((product) => (
              <Link
                key={product.id}
                href={`/products/${product.slug}`}
                className="group flex flex-col overflow-hidden rounded-xl bg-white text-ink-900 shadow-elevated"
              >
                <div className="relative aspect-square">
                  <Image
                    src={product.primaryImage!.url}
                    alt={product.name}
                    fill
                    sizes="(min-width: 1024px) 14vw, 30vw"
                    className="object-contain p-2 sm:p-3 transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="p-2 pt-0 sm:p-3 sm:pt-0">
                  <p className="line-clamp-2 text-[11px] font-medium leading-snug sm:text-xs">{product.name}</p>
                  <p className="mt-1 break-words text-[11px] font-extrabold leading-tight text-brand-700 min-[400px]:text-xs sm:text-sm">
                    {formatPrice(Number(product.basePrice), product.currency)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
    )}
    </div>
  );
}
