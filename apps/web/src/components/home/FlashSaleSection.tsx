import Link from "@/components/ui/AppLink";
import { Container } from "@/components/ui/Container";
import { CountdownTimer } from "@/components/home/CountdownTimer";
import { ProductCarousel } from "@/components/storefront/ProductCarousel";
import { serverApiRequest } from "@/lib/server-api";
import type { ProductSummary } from "@/types/product";

export interface LiveFlashSale {
  sale: { id: string; name: string; endsAt: string } | null;
  products: ProductSummary[];
}

/**
 * Home-page flash sale rail. Shows the sale that's live right now (set up in
 * Admin → Flash Sales) with a countdown to its end, and renders nothing when
 * there isn't one.
 */
export async function FlashSaleSection() {
  const data = await serverApiRequest<LiveFlashSale>("/flash-sales", { revalidate: 60, tags: ["flash"] });
  if (!data?.sale || data.products.length === 0) return null;

  return (
    <Container className="max-w-[1600px] px-3 py-5 sm:px-6 lg:px-8">
      <section className="overflow-hidden rounded-2xl border border-deal-200 bg-white dark:border-surface-800 dark:bg-surface-900">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-deal-600 px-4 py-3 text-white sm:px-6">
          <div className="flex items-center gap-2">
            <svg viewBox="0 0 20 20" className="h-6 w-6 shrink-0 text-accent-300" fill="currentColor" aria-hidden="true">
              <path d="M11.3 1.5L3.5 11.2h5.1l-1 7.3 7.9-9.9h-5.2z" />
            </svg>
            <h2 className="text-lg font-extrabold uppercase tracking-tight sm:text-xl">{data.sale.name}</h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-white/85">Ends in</span>
            <CountdownTimer targetIso={new Date(data.sale.endsAt).toISOString()} showDays />
          </div>
        </div>
        <div className="p-3 sm:p-5">
          <ProductCarousel products={data.products} />
          <div className="mt-3 text-right">
            <Link href="/flash-sales" className="text-sm font-semibold text-brand-600 hover:underline">
              See all flash-sale items →
            </Link>
          </div>
        </div>
      </section>
    </Container>
  );
}
