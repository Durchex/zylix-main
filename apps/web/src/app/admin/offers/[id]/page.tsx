"use client";

import { use } from "react";
import { OfferForm } from "@/app/admin/offers/OfferForm";

export default function EditOfferPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-ink-900 dark:text-neutral-50">Edit special offer</h1>
      <div className="mt-6 max-w-2xl">
        <OfferForm offerId={id} />
      </div>
    </div>
  );
}
