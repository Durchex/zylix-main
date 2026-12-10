"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { adminCategoriesApi, adminProductsApi, type AdminProductListParams } from "@/lib/api/admin";
import { formatPrice } from "@/lib/utils";
import type { AdminCategory, AdminProduct } from "@/types/admin";

const PAGE = 50;
export type SortKey = NonNullable<AdminProductListParams["sort"]>;
const SORTS: Array<[SortKey, string]> = [
  ["newest", "Newest"],
  ["price_desc", "Price: high → low"],
  ["price_asc", "Price: low → high"],
  ["name", "Name A–Z"],
];

/** Loads ALL active products page by page, with search / category / sort / price-range filters. */
export function useProductBrowser() {
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [rows, setRows] = useState<AdminProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);

  const load = useCallback(
    (pageNo: number) => {
      const mine = ++seq.current;
      setBusy(true);
      adminProductsApi
        .list({
          status: "ACTIVE",
          search: query.trim() || undefined,
          categoryId: categoryId || undefined,
          sort,
          minPrice: minPrice !== "" && Number(minPrice) >= 0 ? Number(minPrice) : undefined,
          maxPrice: maxPrice !== "" && Number(maxPrice) >= 0 ? Number(maxPrice) : undefined,
          page: pageNo,
          pageSize: PAGE,
        })
        .then((res) => {
          if (mine !== seq.current) return;
          setRows((prev) => (pageNo === 1 ? res.items : [...prev, ...res.items]));
          setTotal(res.total ?? res.items.length);
          setPage(pageNo);
        })
        .catch(() => mine === seq.current && pageNo === 1 && setRows([]))
        .finally(() => mine === seq.current && setBusy(false));
    },
    [query, categoryId, sort, minPrice, maxPrice],
  );

  useEffect(() => {
    const t = setTimeout(() => load(1), 300);
    return () => clearTimeout(t);
  }, [load]);

  const anyFilter = !!(query || categoryId || minPrice || maxPrice || sort !== "newest");
  function reset() {
    setQuery("");
    setCategoryId("");
    setSort("newest");
    setMinPrice("");
    setMaxPrice("");
  }

  return {
    rows, total, busy, hasMore: rows.length < total, loadMore: () => load(page + 1),
    filters: { query, setQuery, categoryId, setCategoryId, sort, setSort, minPrice, setMinPrice, maxPrice, setMaxPrice, anyFilter, reset },
  };
}

type Filters = ReturnType<typeof useProductBrowser>["filters"];

const selectCls = "h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 dark:border-surface-700 dark:bg-surface-900";

export function ProductFilters({ f }: { f: Filters }) {
  const [cats, setCats] = useState<AdminCategory[]>([]);
  useEffect(() => {
    adminCategoriesApi.list().then((r) => setCats(r.categories)).catch(() => undefined);
  }, []);
  return (
    <div className="space-y-3">
      <Input label="Search products" placeholder="Name, brand or SKU — or leave empty to browse everything" value={f.query} onChange={(e) => f.setQuery(e.target.value)} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-neutral-700 dark:text-neutral-300">Category</span>
          <select value={f.categoryId} onChange={(e) => f.setCategoryId(e.target.value)} className={selectCls}>
            <option value="">All categories</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c._count ? ` (${c._count.products})` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-neutral-700 dark:text-neutral-300">Sort by</span>
          <select value={f.sort} onChange={(e) => f.setSort(e.target.value as SortKey)} className={selectCls}>
            {SORTS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-36">
          <Input label="Price from (₦)" type="number" min={0} value={f.minPrice} onChange={(e) => f.setMinPrice(e.target.value)} />
        </div>
        <div className="w-36">
          <Input label="Price to (₦)" type="number" min={0} value={f.maxPrice} onChange={(e) => f.setMaxPrice(e.target.value)} />
        </div>
        {f.anyFilter && (
          <button type="button" className="pb-3 text-sm font-semibold text-brand-600 hover:underline" onClick={f.reset}>
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}

export function ProductRowPrice({ base, compare }: { base: number; compare?: number | null }) {
  return (
    <span className="whitespace-nowrap text-sm">
      <span className="font-bold text-ink-900 dark:text-neutral-50">{formatPrice(base)}</span>
      {compare && compare > base ? <span className="ml-1.5 text-xs text-neutral-400 line-through">{formatPrice(compare)}</span> : null}
    </span>
  );
}

export function ProductThumb({ url, size = 40 }: { url?: string | null; size?: number }) {
  return (
    <span className="relative shrink-0 overflow-hidden rounded-lg bg-neutral-50" style={{ width: size, height: size }}>
      {url && <Image src={url} alt="" fill sizes={`${size}px`} className="object-contain p-0.5" />}
    </span>
  );
}

export function LoadMore({ show, busy, left, onClick }: { show: boolean; busy: boolean; left: number; onClick: () => void }) {
  if (!show) return null;
  return (
    <div className="border-t border-neutral-200 p-2 text-center dark:border-surface-700">
      <Button type="button" variant="outline" size="sm" isLoading={busy} onClick={onClick}>
        Load more ({left} left)
      </Button>
    </div>
  );
}
