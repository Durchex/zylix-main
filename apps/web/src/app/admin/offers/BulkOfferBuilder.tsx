"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Card, CardBody } from "@/components/ui/Card";
import { adminOffersApi, adminProductsApi, type AdminProductListParams } from "@/lib/api/admin";
import { ApiRequestError } from "@/lib/api-client";
import { formatPrice } from "@/lib/utils";
import type { AdminProduct } from "@/types/admin";
import { GiftCard, giftsToPayload, newGift, type GiftDraft, type PickedProduct } from "./OfferForm";

const PAGE = 50;
const MAX_ITEMS = 100;

interface Item {
  product: PickedProduct;
  gifts: GiftDraft[];
  checked: boolean;
  open: boolean;
}

const SORTS: Array<[NonNullable<AdminProductListParams["sort"]>, string]> = [
  ["newest", "Newest"],
  ["price_desc", "Price: high → low"],
  ["price_asc", "Price: low → high"],
  ["name", "Name A–Z"],
];

function toPicked(p: AdminProduct): PickedProduct {
  return {
    id: p.id,
    name: p.name,
    imageUrl: p.images?.[0]?.url ?? null,
    basePrice: Number(p.basePrice),
    compareAtPrice: p.compareAtPrice ? Number(p.compareAtPrice) : null,
  };
}

function Price({ p }: { p: PickedProduct }) {
  return (
    <span className="whitespace-nowrap text-sm">
      <span className="font-bold text-ink-900 dark:text-neutral-50">{formatPrice(p.basePrice ?? 0)}</span>
      {p.compareAtPrice && p.compareAtPrice > (p.basePrice ?? 0) ? (
        <span className="ml-1.5 text-xs text-neutral-400 line-through">{formatPrice(p.compareAtPrice)}</span>
      ) : null}
    </span>
  );
}

function Thumb({ url, size = 40 }: { url: string | null; size?: number }) {
  return (
    <span className="relative shrink-0 overflow-hidden rounded-lg bg-neutral-50" style={{ width: size, height: size }}>
      {url && <Image src={url} alt="" fill sizes={`${size}px`} className="object-contain p-0.5" />}
    </span>
  );
}

function giftLabel(g: GiftDraft) {
  return g.mode === "existing" ? g.product?.name ?? "(pick a product)" : g.name || "(unnamed new item)";
}

export function BulkOfferBuilder() {
  const router = useRouter();

  // ----- catalog browser -----
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<NonNullable<AdminProductListParams["sort"]>>("newest");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [rows, setRows] = useState<AdminProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [hasOffer, setHasOffer] = useState<Set<string>>(new Set());
  const seq = useRef(0);

  // ----- offers being built -----
  const [items, setItems] = useState<Item[]>([]);
  const [shared, setShared] = useState<GiftDraft[]>([]);
  const [sortOrder, setSortOrder] = useState("0");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const added = useMemo(() => new Set(items.map((i) => i.product.id)), [items]);

  useEffect(() => {
    adminOffersApi
      .list()
      .then((r) => setHasOffer(new Set(r.items.map((o) => o.product.id))))
      .catch(() => undefined);
  }, []);

  const load = useCallback(
    (pageNo: number) => {
      const mine = ++seq.current;
      setBusy(true);
      const min = Number(minPrice);
      const max = Number(maxPrice);
      adminProductsApi
        .list({
          status: "ACTIVE",
          search: query.trim() || undefined,
          sort,
          minPrice: minPrice && min >= 0 ? min : undefined,
          maxPrice: maxPrice && max >= 0 ? max : undefined,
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
    [query, sort, minPrice, maxPrice],
  );

  // Reload from page 1 whenever a filter changes (debounced for typing).
  useEffect(() => {
    const t = setTimeout(() => load(1), 300);
    return () => clearTimeout(t);
  }, [load]);

  const selectable = rows.filter((p) => !added.has(p.id) && !hasOffer.has(p.id));
  const tickedShown = selectable.filter((p) => ticked.has(p.id));

  function toggleTick(id: string) {
    setTicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function addProducts(list: AdminProduct[]) {
    const room = MAX_ITEMS - items.length;
    const fresh = list.filter((p) => !added.has(p.id) && !hasOffer.has(p.id)).slice(0, Math.max(0, room));
    if (fresh.length === 0) return;
    setItems((prev) => [...prev, ...fresh.map((p) => ({ product: toPicked(p), gifts: [], checked: false, open: false }))]);
    setTicked((s) => {
      const n = new Set(s);
      fresh.forEach((p) => n.delete(p.id));
      return n;
    });
    setNotice(list.length > fresh.length && room < list.length ? `Limit is ${MAX_ITEMS} offers per batch.` : null);
  }

  function patchItem(id: string, patch: Partial<Item>) {
    setItems((all) => all.map((i) => (i.product.id === id ? { ...i, ...patch } : i)));
  }
  function patchItemGift(id: string, key: number, patch: Partial<GiftDraft>) {
    setItems((all) =>
      all.map((i) => (i.product.id === id ? { ...i, gifts: i.gifts.map((g) => (g.key === key ? { ...g, ...patch } : g)) } : i)),
    );
  }

  const checkedItems = items.filter((i) => i.checked);
  const targetCount = checkedItems.length > 0 ? checkedItems.length : items.length;

  function applyShared() {
    setError(null);
    const res = giftsToPayload(shared);
    if ("error" in res) return setError(res.error);
    const copy = () => shared.map((g) => ({ ...g, key: newGift().key }));
    setItems((all) => all.map((i) => (checkedItems.length === 0 || i.checked ? { ...i, gifts: copy() } : i)));
    setNotice(`Gifts set on ${targetCount} product${targetCount === 1 ? "" : "s"}. You can still change any single one below.`);
  }

  async function submit() {
    setError(null);
    if (items.length === 0) return setError("Add at least one product first.");
    const payload = [];
    for (const it of items) {
      const g = giftsToPayload(it.gifts);
      if ("error" in g) {
        patchItem(it.product.id, { open: true });
        return setError(`${it.product.name}: ${g.error}`);
      }
      payload.push({ productId: it.product.id, gifts: g.payload });
    }
    setSaving(true);
    try {
      const res = await adminOffersApi.createBulk({
        items: payload,
        sortOrder: Number(sortOrder) || 0,
        isActive,
        startsAt: startsAt ? new Date(startsAt).toISOString() : null,
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
      });
      router.push(`/admin/offers?created=${res.created}&skipped=${res.skipped}`);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong.");
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && <Alert variant="error">{error}</Alert>}

      {/* 1. Browse the catalog with prices */}
      <Card>
        <CardBody className="space-y-4">
          <h2 className="font-semibold text-ink-900 dark:text-neutral-50">1. Choose products (prices shown)</h2>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <Input label="Search products" placeholder="Name, brand or SKU — or leave empty to browse everything" value={query} onChange={(e) => setQuery(e.target.value)} />
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-neutral-700 dark:text-neutral-300">Sort by</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as typeof sort)}
                className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 dark:border-surface-700 dark:bg-surface-900"
              >
                {SORTS.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
            <Input label="Price from (₦)" type="number" min={0} value={minPrice} onChange={(e) => setMinPrice(e.target.value)} />
            <Input label="Price to (₦)" type="number" min={0} value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
          </div>

          <div className="rounded-xl border border-neutral-200 dark:border-surface-700">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 px-3 py-2 text-sm dark:border-surface-700">
              <span className="text-neutral-500">
                {busy && rows.length === 0 ? "Loading…" : `Showing ${rows.length} of ${total} active products`}
              </span>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  className="font-semibold text-brand-600 hover:underline disabled:opacity-40"
                  disabled={tickedShown.length === selectable.length}
                  onClick={() => setTicked(new Set([...ticked, ...selectable.map((p) => p.id)]))}
                >
                  Tick all {selectable.length} shown
                </button>
                <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={() => setTicked(new Set())}>
                  Untick all
                </button>
              </div>
            </div>
            <ul className="max-h-[28rem] overflow-auto">
              {rows.map((p) => {
                const done = added.has(p.id);
                const taken = hasOffer.has(p.id);
                const pk = toPicked(p);
                return (
                  <li key={p.id}>
                    <label className={`flex items-center gap-3 px-3 py-2 text-sm ${done || taken ? "opacity-60" : "cursor-pointer hover:bg-neutral-50 dark:hover:bg-surface-800"}`}>
                      <input
                        type="checkbox"
                        className="h-4 w-4 shrink-0"
                        disabled={done || taken}
                        checked={done || ticked.has(p.id)}
                        onChange={() => toggleTick(p.id)}
                        aria-label={`Choose ${p.name}`}
                      />
                      <Thumb url={pk.imageUrl} />
                      <span className="line-clamp-2 min-w-0 flex-1">{p.name}</span>
                      <span className="shrink-0 text-right">
                        <Price p={pk} />
                        {(done || taken) && <span className="block text-[11px] text-neutral-500">{done ? "Added below" : "Already has an offer"}</span>}
                      </span>
                    </label>
                  </li>
                );
              })}
              {!busy && rows.length === 0 && <li className="px-3 py-6 text-center text-sm text-neutral-500">No products match.</li>}
            </ul>
            {rows.length < total && (
              <div className="border-t border-neutral-200 p-2 text-center dark:border-surface-700">
                <Button type="button" variant="outline" size="sm" isLoading={busy} onClick={() => load(page + 1)}>
                  Load more ({total - rows.length} left)
                </Button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={ticked.size === 0} onClick={() => addProducts(rows.filter((p) => ticked.has(p.id)))}>
              Add {ticked.size || ""} ticked to my offers
            </Button>
          </div>
        </CardBody>
      </Card>

      {/* 2. Gifts per product */}
      <Card>
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-ink-900 dark:text-neutral-50">2. Offers to create ({items.length})</h2>
            {items.length > 0 && (
              <div className="flex gap-3 text-sm">
                <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={() => setItems((a) => a.map((i) => ({ ...i, checked: true })))}>
                  Select all
                </button>
                <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={() => setItems((a) => a.map((i) => ({ ...i, checked: false })))}>
                  Select none
                </button>
                <button type="button" className="font-semibold text-error hover:underline" onClick={() => setItems([])}>
                  Clear
                </button>
              </div>
            )}
          </div>

          {items.length === 0 ? (
            <p className="text-sm text-neutral-500">Tick products above and press “Add ticked to my offers”. Then choose the free gift(s) for each one here.</p>
          ) : (
            <>
              <div className="space-y-3 rounded-xl bg-neutral-50 p-3 dark:bg-surface-800">
                <p className="text-sm font-medium">
                  Same gift for many: {checkedItems.length > 0 ? `${checkedItems.length} of ${items.length} selected` : `nothing selected — applies to all ${items.length}`}
                </p>
                {shared.map((g) => (
                  <GiftCard
                    key={g.key}
                    gift={g}
                    onChange={(patch) => setShared((a) => a.map((x) => (x.key === g.key ? { ...x, ...patch } : x)))}
                    onRemove={() => setShared((a) => a.filter((x) => x.key !== g.key))}
                  />
                ))}
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" disabled={shared.length >= 4} onClick={() => setShared((a) => [...a, newGift()])}>
                    + Add gift
                  </Button>
                  <Button type="button" size="sm" disabled={shared.length === 0} onClick={applyShared}>
                    Give these gifts to {checkedItems.length > 0 ? `${checkedItems.length} selected` : `all ${items.length}`}
                  </Button>
                </div>
                <p className="text-xs text-neutral-500">This replaces the gifts on those products. Each product can still be changed on its own below.</p>
                {notice && <p className="text-xs font-medium text-success">{notice}</p>}
              </div>

              {items.map((it) => (
                <div key={it.product.id} className="rounded-xl border border-neutral-200 p-3 dark:border-surface-800">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      className="h-4 w-4 shrink-0"
                      checked={it.checked}
                      aria-label={`Select ${it.product.name}`}
                      onChange={() => patchItem(it.product.id, { checked: !it.checked })}
                    />
                    <Thumb url={it.product.imageUrl} size={48} />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-medium">{it.product.name}</p>
                      <Price p={it.product} />
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${it.product.name}`}
                      className="shrink-0 text-sm font-medium text-error hover:underline"
                      onClick={() => setItems((a) => a.filter((x) => x.product.id !== it.product.id))}
                    >
                      Remove
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 pl-7">
                    {it.gifts.length === 0 ? (
                      <span className="text-xs text-neutral-500">No free gift</span>
                    ) : (
                      it.gifts.map((g) => (
                        <span key={g.key} className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 dark:bg-surface-800 dark:text-brand-300">
                          🎁 {giftLabel(g)}
                        </span>
                      ))
                    )}
                    <button type="button" className="text-xs font-semibold text-brand-600 hover:underline" onClick={() => patchItem(it.product.id, { open: !it.open })}>
                      {it.open ? "Done" : it.gifts.length ? "Edit gifts" : "Choose gift"}
                    </button>
                  </div>
                  {it.open && (
                    <div className="mt-3 space-y-3 pl-7">
                      {it.gifts.map((g) => (
                        <GiftCard
                          key={g.key}
                          gift={g}
                          onChange={(patch) => patchItemGift(it.product.id, g.key, patch)}
                          onRemove={() => patchItem(it.product.id, { gifts: it.gifts.filter((x) => x.key !== g.key) })}
                        />
                      ))}
                      <Button type="button" variant="outline" size="sm" disabled={it.gifts.length >= 4} onClick={() => patchItem(it.product.id, { gifts: [...it.gifts, newGift()] })}>
                        + Add gift
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </>
          )}
        </CardBody>
      </Card>

      {/* 3. Schedule */}
      <Card>
        <CardBody className="space-y-4">
          <h2 className="font-semibold text-ink-900 dark:text-neutral-50">3. Schedule (optional)</h2>
          <p className="text-xs text-neutral-500">Each slide uses its product&apos;s own name and description. You can edit any one afterwards.</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Position (0 = first)" type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
            <Input label="Starts" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
            <Input label="Ends" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4" />
            Show on the home page
          </label>
        </CardBody>
      </Card>

      <Button type="button" isLoading={saving} onClick={submit}>
        Create {items.length || ""} offer{items.length === 1 ? "" : "s"}
      </Button>
    </div>
  );
}
