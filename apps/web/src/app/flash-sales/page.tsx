import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { ProductGrid, ProductGridEmpty } from "@/components/storefront/ProductGrid";
import { CountdownTimer } from "@/components/home/CountdownTimer";
import { serverApiRequest } from "@/lib/server-api";
import type { LiveFlashSale } from "@/components/home/FlashSaleSection";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "Flash Sales",
  description: "Limited-time flash sale prices on electronics and appliances at ZylixStore.",
  alternates: { canonical: "/flash-sales" },
};

export default async function FlashSalesPage() {
  const data = await serverApiRequest<LiveFlashSale>("/flash-sales", { revalidate: 60, tags: ["flash"] });
  const live = data?.sale && data.products.length > 0 ? data : null;

  return (
    <Container className="max-w-[1600px] py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-ink-900 dark:text-neutral-50 sm:text-3xl">
          ⚡ {live?.sale?.name ?? "Flash Sales"}
        </h1>
        {live?.sale && (
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Ends in</span>
            <CountdownTimer targetIso={new Date(live.sale.endsAt).toISOString()} showDays />
          </div>
        )}
      </div>
      <div className="mt-6">
        {live ? <ProductGrid products={live.products} /> : <ProductGridEmpty message="No flash sale is running right now — check back soon." />}
      </div>
    </Container>
  );
}
