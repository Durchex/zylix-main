"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Card, CardBody } from "@/components/ui/Card";
import { MultiProductPicker } from "@/components/admin/MultiProductPicker";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { adminOffersApi, adminProductsApi } from "@/lib/api/admin";
import { formatPrice } from "@/lib/utils";
import { ApiRequestError } from "@/lib/api-client";
import type { AdminProduct } from "@/types/admin";

export interface PickedProduct {
  id: string;
  name: string;
  imageUrl: string | null;
  basePrice?: number;
  compareAtPrice?: number | null;
}

export interface GiftDraft {
  key: number;
  mode: "existing" | "custom";
  product: PickedProduct | null;
  name: string;
  imageUrl: string;
  description: string;
}

function toPicked(p: AdminProduct): PickedProduct {
  return { id: p.id, name: p.name, imageUrl: p.images?.[0]?.url ?? null, basePrice: Number(p.basePrice) };
}

/** Search-as-you-type picker over the existing catalog. */
export function ProductPicker({
  value,
  onChange,
  label,
}: {
  value: PickedProduct | null;
  onChange: (p: PickedProduct | null) => void;
  label: string;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AdminProduct[]>([]);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    const mine = ++seq.current;
    const timer = setTimeout(() => {
      setBusy(true);
      adminProductsApi
        .list({ search: query.trim(), pageSize: 8 })
        .then((res) => mine === seq.current && setResults(res.items))
        .catch(() => mine === seq.current && setResults([]))
        .finally(() => mine === seq.current && setBusy(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  if (value) {
    return (
      <div>
        <p className="mb-1 text-sm font-medium text-neutral-700 dark:text-neutral-300">{label}</p>
        <div className="flex items-center gap-3 rounded-xl border border-neutral-300 p-2 dark:border-surface-700">
          <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-neutral-50">
            {value.imageUrl && <Image src={value.imageUrl} alt="" fill sizes="48px" className="object-contain p-1" />}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{value.name}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => onChange(null)}>
            Change
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <Input label={label} placeholder="Search products by name…" value={query} onChange={(e) => setQuery(e.target.value)} />
      {(busy || results.length > 0) && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-neutral-200 bg-white shadow-elevated dark:border-surface-700 dark:bg-surface-900">
          {busy && <li className="px-3 py-2 text-sm text-neutral-500">Searching…</li>}
          {results.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  onChange(toPicked(p));
                  setQuery("");
                  setResults([]);
                }}
                className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-neutral-50 dark:hover:bg-surface-800"
              >
                <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded bg-neutral-50">
                  {p.images?.[0]?.url && <Image src={p.images[0].url} alt="" fill sizes="36px" className="object-contain" />}
                </span>
                <span className="line-clamp-2 min-w-0 flex-1">{p.name}</span>
                <span className="shrink-0 font-semibold">{formatPrice(p.basePrice)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

let giftKey = 0;
export const newGift = (): GiftDraft => ({ key: ++giftKey, mode: "existing", product: null, name: "", imageUrl: "", description: "" });

/** Validates drafts and turns them into the API payload (or an error message). */
export function giftsToPayload(gifts: GiftDraft[]): { error: string } | { payload: Array<Record<string, unknown>> } {
  const payload: Array<Record<string, unknown>> = [];
  for (const g of gifts) {
    if (g.mode === "existing") {
      if (!g.product) return { error: "Pick a product for each free gift (or switch it to a new item)." };
      payload.push({ productId: g.product.id, description: g.description || null });
    } else {
      if (!g.name.trim()) return { error: "Give each new free gift a name." };
      payload.push({ name: g.name.trim(), imageUrl: g.imageUrl || null, description: g.description || null });
    }
  }
  return { payload };
}

/** One free-gift editor card: from the store (with prices) or a brand-new item with an image. */
export function GiftCard({
  gift,
  onChange,
  onRemove,
}: {
  gift: GiftDraft;
  onChange: (patch: Partial<GiftDraft>) => void;
  onRemove: () => void;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-neutral-200 p-3 dark:border-surface-800">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex overflow-hidden rounded-lg border border-neutral-300 text-sm dark:border-surface-700">
          {(["existing", "custom"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChange({ mode: m })}
              className={`px-3 py-1.5 ${gift.mode === m ? "bg-brand-600 text-white" : "bg-white text-neutral-700 dark:bg-surface-900 dark:text-neutral-300"}`}
            >
              {m === "existing" ? "From the store" : "New item"}
            </button>
          ))}
        </div>
        <button type="button" onClick={onRemove} className="text-sm font-medium text-error hover:underline">
          Remove
        </button>
      </div>
      {gift.mode === "existing" ? (
        <ProductPicker label="Gift product" value={gift.product} onChange={(p) => onChange({ product: p })} />
      ) : (
        <>
          <Input label="Gift name" placeholder="e.g. PlayStation 5" value={gift.name} onChange={(e) => onChange({ name: e.target.value })} />
          <ImageUploadField label="Gift image" value={gift.imageUrl} onChange={(url) => onChange({ imageUrl: url })} />
        </>
      )}
      <Input
        label="Short note (optional)"
        placeholder="Shown under the gift name"
        value={gift.description}
        maxLength={300}
        onChange={(e) => onChange({ description: e.target.value })}
      />
    </div>
  );
}

export function OfferForm({ offerId, bulk = false }: { offerId?: string; bulk?: boolean }) {
  const router = useRouter();
  const [product, setProduct] = useState<PickedProduct | null>(null);
  const [products, setProducts] = useState<PickedProduct[]>([]);
  const [gifts, setGifts] = useState<GiftDraft[]>([]);
  const [headline, setHeadline] = useState("");
  const [blurb, setBlurb] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!offerId) return;
    adminOffersApi
      .getById(offerId)
      .then(({ offer }) => {
        setProduct({ id: offer.product.id, name: offer.product.name, imageUrl: offer.product.imageUrl });
        setHeadline(offer.headline === offer.product.name ? "" : offer.headline);
        setBlurb(offer.blurb);
        setSortOrder(String(offer.sortOrder));
        setIsActive(offer.isActive);
        setStartsAt(offer.startsAt ? offer.startsAt.slice(0, 16) : "");
        setEndsAt(offer.endsAt ? offer.endsAt.slice(0, 16) : "");
        setGifts(
          (offer.raw?.gifts ?? []).map((g, i) => ({
            key: ++giftKey,
            mode: g.productId ? "existing" : "custom",
            product: g.productId ? { id: String(g.productId), name: offer.gifts[i]?.name ?? "Linked product", imageUrl: offer.gifts[i]?.imageUrl ?? null } : null,
            name: g.name ?? "",
            imageUrl: g.imageUrl ?? "",
            description: g.description ?? "",
          })),
        );
      })
      .catch((err) => setError(err instanceof ApiRequestError ? err.message : "Could not load the offer."));
  }, [offerId]);

  function patchGift(key: number, patch: Partial<GiftDraft>) {
    setGifts((all) => all.map((g) => (g.key === key ? { ...g, ...patch } : g)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (bulk ? products.length === 0 : !product) return setError("Choose the product(s) that are on special offer.");
    const giftPayload = [];
    for (const g of gifts) {
      if (g.mode === "existing") {
        if (!g.product) return setError("Pick a product for each free gift (or switch it to a new item).");
        giftPayload.push({ productId: g.product.id, description: g.description || null });
      } else {
        if (!g.name.trim()) return setError("Give each new free gift a name.");
        giftPayload.push({ name: g.name.trim(), imageUrl: g.imageUrl || null, description: g.description || null });
      }
    }
    if (bulk) {
      setSaving(true);
      try {
        const res = await adminOffersApi.createBulk({
          productIds: products.map((p) => p.id),
          gifts: giftPayload,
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
      return;
    }
    const body = {
      productId: product!.id,
      gifts: giftPayload,
      headline: headline.trim() || null,
      blurb: blurb.trim() || null,
      sortOrder: Number(sortOrder) || 0,
      isActive,
      startsAt: startsAt ? new Date(startsAt).toISOString() : null,
      endsAt: endsAt ? new Date(endsAt).toISOString() : null,
    };
    setSaving(true);
    try {
      if (offerId) await adminOffersApi.update(offerId, body);
      else await adminOffersApi.create(body);
      router.push("/admin/offers");
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      {error && <Alert variant="error">{error}</Alert>}

      <Card>
        <CardBody className="space-y-4">
          <h2 className="font-semibold text-ink-900 dark:text-neutral-50">{bulk ? "1. Products on special offer" : "1. Product on special offer"}</h2>
          {bulk ? (
            <MultiProductPicker selected={products} onChange={setProducts} />
          ) : (
            <ProductPicker label="Product" value={product} onChange={setProduct} />
          )}
          <p className="text-xs text-neutral-500">
            To show a discount, lower the product&apos;s price and set its &quot;compare-at&quot; (old) price in
            Catalog → Products — the slide shows both automatically.
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold text-ink-900 dark:text-neutral-50">2. Free gifts that come with {bulk ? "each one" : "it"}</h2>
            <Button type="button" variant="outline" size="sm" disabled={gifts.length >= 4} onClick={() => setGifts((g) => [...g, newGift()])}>
              + Add gift
            </Button>
          </div>
          {gifts.length === 0 && <p className="text-sm text-neutral-500">No gifts yet — the slide will just feature the product.</p>}
          {gifts.map((g) => (
            <GiftCard key={g.key} gift={g} onChange={(patch) => patchGift(g.key, patch)} onRemove={() => setGifts((all) => all.filter((x) => x.key !== g.key))} />
          ))}
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-4">
          <h2 className="font-semibold text-ink-900 dark:text-neutral-50">3. Wording &amp; schedule (all optional)</h2>
          {!bulk && <Input label="Headline" placeholder="Defaults to the product name" value={headline} maxLength={120} onChange={(e) => setHeadline(e.target.value)} />}
          {!bulk && <Textarea label="Short write-up" rows={3} placeholder="Defaults to the start of the product description" value={blurb} maxLength={400} onChange={(e) => setBlurb(e.target.value)} />}
          {bulk && <p className="text-xs text-neutral-500">Each slide uses its product&apos;s own name and description. You can edit any one afterwards.</p>}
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

      <Button type="submit" isLoading={saving}>
        {offerId ? "Save offer" : bulk ? `Create ${products.length || ""} offers`.replace("  "," ") : "Create offer"}
      </Button>
    </form>
  );
}
