"use client";

import { Button } from "@/components/ui/Button";
import type { PickedProduct } from "@/app/admin/offers/OfferForm";
import type { AdminProduct } from "@/types/admin";
import { LoadMore, ProductFilters, ProductRowPrice, ProductThumb, useProductBrowser } from "./ProductBrowser";

const toPicked = (p: AdminProduct): PickedProduct => ({
  id: p.id,
  name: p.name,
  imageUrl: p.images?.[0]?.url ?? null,
  basePrice: Number(p.basePrice),
  compareAtPrice: p.compareAtPrice ? Number(p.compareAtPrice) : null,
});

/**
 * Browse the whole active catalog (with prices and filters) and tick as many
 * products as needed. Selection survives filter changes.
 */
export function MultiProductPicker({
  selected,
  onChange,
  max = 100,
}: {
  selected: PickedProduct[];
  onChange: (next: PickedProduct[]) => void;
  max?: number;
}) {
  const b = useProductBrowser();
  const chosen = new Set(selected.map((p) => p.id));

  function toggle(p: AdminProduct) {
    if (chosen.has(p.id)) onChange(selected.filter((s) => s.id !== p.id));
    else if (selected.length < max) onChange([...selected, toPicked(p)]);
  }
  function tickAllShown() {
    const add = b.rows.filter((p) => !chosen.has(p.id)).slice(0, max - selected.length).map(toPicked);
    onChange([...selected, ...add]);
  }
  const allShownChosen = b.rows.length > 0 && b.rows.every((p) => chosen.has(p.id));

  return (
    <div className="space-y-3">
      <ProductFilters f={b.filters} />

      <div className="rounded-xl border border-neutral-200 dark:border-surface-700">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 px-3 py-2 text-sm dark:border-surface-700">
          <span className="text-neutral-500">{b.busy && b.rows.length === 0 ? "Loading…" : `Showing ${b.rows.length} of ${b.total} active products`}</span>
          {b.rows.length > 0 && (
            <button
              type="button"
              className="font-semibold text-brand-600 hover:underline"
              onClick={allShownChosen ? () => onChange(selected.filter((s) => !b.rows.some((r) => r.id === s.id))) : tickAllShown}
            >
              {allShownChosen ? "Untick all shown" : `Tick all ${b.rows.length} shown`}
            </button>
          )}
        </div>
        <ul className="max-h-[28rem] overflow-auto">
          {b.rows.map((p) => (
            <li key={p.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-neutral-50 dark:hover:bg-surface-800">
                <input type="checkbox" className="h-4 w-4 shrink-0" checked={chosen.has(p.id)} onChange={() => toggle(p)} />
                <ProductThumb url={p.images?.[0]?.url} />
                <span className="line-clamp-2 min-w-0 flex-1">{p.name}</span>
                <ProductRowPrice base={Number(p.basePrice)} compare={p.compareAtPrice ? Number(p.compareAtPrice) : null} />
              </label>
            </li>
          ))}
          {!b.busy && b.rows.length === 0 && <li className="px-3 py-6 text-center text-sm text-neutral-500">No products match.</li>}
        </ul>
        <LoadMore show={b.hasMore} busy={b.busy} left={b.total - b.rows.length} onClick={b.loadMore} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-ink-900 dark:text-neutral-50">
          {selected.length} product{selected.length === 1 ? "" : "s"} selected{selected.length >= max ? ` (maximum ${max})` : ""}
        </p>
        {selected.length > 0 && (
          <Button type="button" variant="outline" size="sm" onClick={() => onChange([])}>
            Clear all
          </Button>
        )}
      </div>
    </div>
  );
}
