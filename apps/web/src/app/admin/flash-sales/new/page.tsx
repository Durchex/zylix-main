"use client";

import { FlashSaleForm } from "@/app/admin/flash-sales/FlashSaleForm";

export default function NewFlashSalePage() {
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-ink-900 dark:text-neutral-50">New flash sale</h1>
      <div className="mt-6 max-w-3xl"><FlashSaleForm /></div>
    </div>
  );
}
