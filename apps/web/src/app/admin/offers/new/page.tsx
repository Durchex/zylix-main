"use client";

import { OfferForm } from "@/app/admin/offers/OfferForm";

export default function NewOfferPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-ink-900 dark:text-neutral-50">New special offer</h1>
      <div className="mt-6 max-w-2xl">
        <OfferForm />
      </div>
    </div>
  );
}
