import Link from "@/components/ui/AppLink";
import Script from "next/script";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { Rating } from "@/components/ui/Rating";
import Image from "next/image";
import { serverApiFetch, serverApiRequest } from "@/lib/server-api";
import type { SpecialOfferView } from "@/types/offer";
import { ImageGallery } from "@/app/products/[slug]/ImageGallery";
import { AddToCartPanel } from "@/app/products/[slug]/AddToCartPanel";
import { RecentlyViewedTracker } from "@/components/storefront/RecentlyViewedTracker";
import type { ProductDetail } from "@/types/product";

// Product pages are rebuilt at most every 2 minutes and otherwise served from
// Vercel's cache, instead of running a function for every single view.
export const revalidate = 300;

// Declaring this (even with nothing to pre-build) is what lets Next generate a
// product's page the first time someone asks for it and then cache it, rather
// than rendering it from scratch on every request.
export async function generateStaticParams() {
  return [];
}

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

/**
 * Resolves to the product, `null` when it genuinely doesn't exist, and throws
 * when the API is having trouble — so a temporary outage shows the error page
 * (never cached, one tap to retry) instead of a cached, misleading 404.
 */
async function getProduct(slug: string) {
  const result = await serverApiFetch<{ product: ProductDetail }>(`/products/${encodeURIComponent(slug)}`, {
    tags: [`product:${slug}`],
  });
  if (result.status === "error") throw new Error(`Product API unavailable for "${slug}"`);
  return result.status === "ok" ? (result.data.product ?? null) : null;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  // Metadata is best-effort: if the API is down the page itself surfaces the
  // error, so this must not throw a second time.
  const product = await getProduct(slug).catch(() => null);
  if (!product) return {};

  return {
    title: product.seoTitle ?? product.name,
    description: product.seoDescription ?? product.description.slice(0, 160),
    openGraph: {
      title: product.name,
      description: product.description.slice(0, 160),
      images: product.primaryImage ? [product.primaryImage.url] : [],
    },
  };
}

/** The product's live special offer, if any. Best-effort: the page works fine without it. */
async function getOffer(slug: string): Promise<SpecialOfferView | null> {
  const res = await serverApiRequest<{ offer: SpecialOfferView | null }>(`/offers/product/${encodeURIComponent(slug)}`, {
    revalidate: 120,
    tags: ["offers", `product:${slug}`],
  });
  return res?.offer ?? null;
}

function GiftList({ offer, compact = false }: { offer: SpecialOfferView; compact?: boolean }) {
  return (
    <ul className={compact ? "space-y-2" : "space-y-3"}>
      {offer.gifts.map((g, i) => (
        <li key={`${g.name}-${i}`} className="flex items-center gap-3 rounded-xl bg-white/80 p-2 dark:bg-surface-900/70">
          <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-white">
            {g.imageUrl && <Image src={g.imageUrl} alt="" fill sizes="56px" className="object-contain p-1" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-ink-900 dark:text-neutral-50">{g.name}</span>
            {g.description && <span className="line-clamp-2 block text-xs text-neutral-600 dark:text-neutral-400">{g.description}</span>}
          </span>
          <span className="shrink-0 rounded-full bg-green-600 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white">Free</span>
        </li>
      ))}
    </ul>
  );
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await getProduct(slug);
  const offer = product ? await getOffer(slug) : null;
  const endsOn = offer?.endsAt
    ? new Date(offer.endsAt).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" })
    : null;

  if (!product) {
    notFound();
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    brand: { "@type": "Brand", name: product.brand },
    sku: product.sku,
    image: product.images.map((img) => img.url),
    offers: {
      "@type": "Offer",
      priceCurrency: product.currency,
      price: product.basePrice,
      availability: product.variants.some((v) => v.stockQuantity > 0)
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    },
    aggregateRating:
      product.reviewCount > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: product.avgRating,
            reviewCount: product.reviewCount,
          }
        : undefined,
  };

  return (
    <Container className="px-4 py-5 sm:px-6 sm:py-10">
      <Script
        id="product-json-ld"
        type="application/ld+json"
        strategy="beforeInteractive"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <RecentlyViewedTracker
        item={{
          id: product.id,
          slug: product.slug,
          name: product.name,
          brand: product.brand,
          price: product.basePrice,
          currency: product.currency,
          imageUrl: product.primaryImage?.url ?? null,
        }}
      />

      <nav className="mb-4 text-xs text-neutral-500 sm:mb-6 sm:text-sm dark:text-neutral-400">
        <Link href="/shop" className="hover:text-ink-900 dark:hover:text-neutral-100">
          Shop
        </Link>{" "}
        /{" "}
        <Link href={`/shop/${product.category.slug}`} className="hover:text-ink-900 dark:hover:text-neutral-100">
          {product.category.name}
        </Link>{" "}
        / <span className="text-ink-900 dark:text-neutral-100">{product.name}</span>
      </nav>

      <div className="grid gap-6 sm:gap-10 lg:grid-cols-2">
        <ImageGallery images={product.images} productName={product.name} />

        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 dark:text-neutral-500">
            {product.brand}
          </p>
          {offer && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-orange-500 to-red-600 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-sm">
              <span aria-hidden="true">★</span> Special offer{offer.gifts.length > 0 ? " · free gift included" : ""}
            </p>
          )}
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink-900 dark:text-neutral-50 sm:text-3xl">
            {product.name}
          </h1>
          <div className="mt-2">
            <Rating value={Number(product.avgRating)} count={product.reviewCount} />
          </div>

          {offer && offer.gifts.length > 0 && (
            <section
              aria-label="Free gifts with this offer"
              className="mt-4 rounded-2xl border-2 border-orange-400 bg-gradient-to-br from-orange-50 to-red-50 p-4 sm:mt-6 dark:border-orange-500/70 dark:from-surface-800 dark:to-surface-900"
            >
              <p className="text-sm font-extrabold uppercase tracking-wide text-red-600 dark:text-orange-400">
                🎁 Buy this, get {offer.gifts.length === 1 ? "this gift" : `these ${offer.gifts.length} gifts`} free
              </p>
              <div className="mt-3">
                <GiftList offer={offer} />
              </div>
              {endsOn && <p className="mt-3 text-xs font-medium text-neutral-600 dark:text-neutral-400">Offer ends {endsOn}</p>}
            </section>
          )}

          <div
            className={
              offer
                ? "mt-4 rounded-xl border-2 border-orange-400 bg-white p-4 shadow-md sm:mt-6 sm:p-5 dark:border-orange-500/70 dark:bg-surface-900"
                : "mt-4 rounded-xl border border-neutral-200 bg-white p-4 sm:mt-6 sm:p-5 dark:border-surface-800 dark:bg-surface-900"
            }
          >
            <AddToCartPanel product={product} />
            {offer && offer.gifts.length > 0 && (
              <p className="mt-3 text-xs font-medium text-green-700 dark:text-green-400">
                ✓ {offer.gifts.map((g) => g.name).join(" + ")} comes free with this purchase.
              </p>
            )}
          </div>

          <div className="mt-8 border-t border-neutral-200 pt-6 dark:border-surface-800">
            <h2 className="text-sm font-semibold text-ink-900 dark:text-neutral-100">Description</h2>
            {offer && (
              <div className="mt-2 rounded-xl border border-orange-300 bg-orange-50 p-3 text-sm dark:border-orange-500/50 dark:bg-surface-800">
                <p className="font-semibold text-red-600 dark:text-orange-400">Special offer{offer.headline && offer.headline !== product.name ? `: ${offer.headline}` : ""}</p>
                {offer.blurb && offer.blurb !== product.description.slice(0, offer.blurb.length) && (
                  <p className="mt-1 text-neutral-700 dark:text-neutral-300">{offer.blurb}</p>
                )}
                {offer.gifts.length > 0 && (
                  <>
                    <p className="mt-2 font-semibold text-ink-900 dark:text-neutral-100">Free with this product:</p>
                    <div className="mt-2">
                      <GiftList offer={offer} compact />
                    </div>
                  </>
                )}
              </div>
            )}
            <p className="mt-2 whitespace-pre-line text-sm text-neutral-600 dark:text-neutral-400">
              {product.description}
            </p>
          </div>

          {product.attributes.length > 0 && (
            <div className="mt-6 border-t border-neutral-200 pt-6 dark:border-surface-800">
              <h2 className="text-sm font-semibold text-ink-900 dark:text-neutral-100">Specifications</h2>
              <dl className="mt-3 divide-y divide-neutral-100 text-sm dark:divide-surface-800">
                {product.attributes.map((attr) => (
                  <div key={attr.attributeName} className="flex justify-between py-2">
                    <dt className="text-neutral-500 dark:text-neutral-400">{attr.attributeName}</dt>
                    <dd className="text-ink-900 dark:text-neutral-100">{attr.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <div className="mt-6 border-t border-neutral-200 pt-6 text-sm text-neutral-500 dark:border-surface-800 dark:text-neutral-400">
            Brand{" "}
            <Link
              href={`/brands/${encodeURIComponent(product.brand)}`}
              className="font-medium text-brand-600 dark:text-accent-400"
            >
              {product.brand}
            </Link>
          </div>
        </div>
      </div>
    </Container>
  );
}
