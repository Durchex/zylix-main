"use client";

import { use } from "react";
import { FlashSaleForm } from "@/app/admin/flash-sales/FlashSaleForm";

export default function EditFlashSalePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-ink-900 dark:text-neutral-50">Edit flash sale</h1>
      <div className="mt-6 max-w-3xl"><FlashSaleForm saleId={id} /></div>
    </div>
  );
}
