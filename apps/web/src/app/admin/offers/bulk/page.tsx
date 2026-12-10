"use client";

import { OfferForm } from "@/app/admin/offers/OfferForm";

export default function BulkOffersPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-ink-900 dark:text-neutral-50">Bulk add special offers</h1>
      <p className="mt-1 max-w-xl text-sm text-neutral-500">
        Tick many products at once. Each becomes its own slide, with the same free gifts and schedule. Products that
        already have an offer are skipped.
      </p>
      <div className="mt-6 max-w-2xl">
        <OfferForm bulk />
      </div>
    </div>
  );
}
