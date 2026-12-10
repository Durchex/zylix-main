"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { adminProductsApi } from "@/lib/api/admin";
import { formatPrice } from "@/lib/utils";
import type { AdminProduct } from "@/types/admin";
import type { PickedProduct } from "@/app/admin/offers/OfferForm";

const toPicked = (p: AdminProduct): PickedProduct => ({
  id: p.id,
  name: p.name,
  imageUrl: p.images?.[0]?.url ?? null,
  basePrice: Number(p.basePrice),
});

/**
 * Search the catalog and tick as many products as needed in one go.
 * Selection survives new searches, so several searches can be combined
 * (e.g. "LG" then "Hisense") before pressing the form's save button.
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
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AdminProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const chosen = new Set(selected.map((p) => p.id));

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      setTotal(0);
      return;
    }
    const mine = ++seq.current;
    const timer = setTimeout(() => {
      setBusy(true);
      adminProductsApi
        .list({ search: query.trim(), status: "ACTIVE", pageSize: 40 })
        .then((res) => {
          if (mine !== seq.current) return;
          setResults(res.items);
          setTotal(res.total ?? res.items.length);
        })
        .catch(() => mine === seq.current && setResults([]))
        .finally(() => mine === seq.current && setBusy(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  function toggle(p: AdminProduct) {
    if (chosen.has(p.id)) onChange(selected.filter((s) => s.id !== p.id));
    else if (selected.length < max) onChange([...selected, toPicked(p)]);
  }

  function selectAllShown() {
    const room = max - selected.length;
    const add = results.filter((p) => !chosen.has(p.id)).slice(0, room).map(toPicked);
    onChange([...selected, ...add]);
  }

  const allShownChosen = results.length > 0 && results.every((p) => chosen.has(p.id));

  return (
    <div className="space-y-3">
      <Input
        label="Search products to add"
        placeholder="Type a name or brand, e.g. LG, Hisense, soundbar…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {(busy || results.length > 0) && (
        <div className="rounded-xl border border-neutral-200 dark:border-surface-700">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 px-3 py-2 text-sm dark:border-surface-700">
            <span className="text-neutral-500">
              {busy ? "Searching…" : `Showing ${results.length}${total > results.length ? ` of ${total}` : ""} active products`}
            </span>
            {results.length > 0 && (
              <button
                type="button"
                className="font-semibold text-brand-600 hover:underline"
                onClick={allShownChosen ? () => onChange(selected.filter((s) => !results.some((r) => r.id === s.id))) : selectAllShown}
              >
                {allShownChosen ? "Untick all shown" : `Tick all ${results.length} shown`}
              </button>
            )}
          </div>
          <ul className="max-h-72 overflow-auto">
            {results.map((p) => (
              <li key={p.id}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-neutral-50 dark:hover:bg-surface-800">
                  <input type="checkbox" className="h-4 w-4 shrink-0" checked={chosen.has(p.id)} onChange={() => toggle(p)} />
                  <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded bg-neutral-50">
                    {p.images?.[0]?.url && <Image src={p.images[0].url} alt="" fill sizes="36px" className="object-contain" />}
                  </span>
                  <span className="line-clamp-2 min-w-0 flex-1">{p.name}</span>
                  <span className="shrink-0 font-semibold">{formatPrice(p.basePrice)}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}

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
