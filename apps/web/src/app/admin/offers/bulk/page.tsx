"use client";

import { BulkOfferBuilder } from "@/app/admin/offers/BulkOfferBuilder";

export default function BulkOffersPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-ink-900 dark:text-neutral-50">Bulk add special offers</h1>
      <p className="mt-1 max-w-xl text-sm text-neutral-500">
        Browse your products with their prices, add the ones you want, then choose the free gift for each — or give the
        same gift to many at once. Products that already have an offer can&apos;t be added twice.
      </p>
      <div className="mt-6 max-w-3xl">
        <BulkOfferBuilder />
      </div>
    </div>
  );
}
