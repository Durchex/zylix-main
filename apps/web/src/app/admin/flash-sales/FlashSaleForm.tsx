"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Card, CardBody } from "@/components/ui/Card";
import { MultiProductPicker } from "@/components/admin/MultiProductPicker";
import type { PickedProduct } from "@/app/admin/offers/OfferForm";
import { adminFlashSalesApi } from "@/lib/api/admin";
import { ApiRequestError } from "@/lib/api-client";
import { formatPrice } from "@/lib/utils";

interface Row {
  product: PickedProduct;
  /** Normal price, for the percent-off hint. */
  originalPrice: number;
  salePrice: string;
  /** Ticked rows are the ones the "apply to" bar changes. */
  checked?: boolean;
}

/** <input type="datetime-local"> wants local time as YYYY-MM-DDTHH:mm. */
function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function FlashSaleForm({ saleId }: { saleId?: string }) {
  const router = useRouter();
  const [name, setName] = useState("Flash Sale");
  const [startsAt, setStartsAt] = useState(() => toLocalInput(new Date()));
  const [endsAt, setEndsAt] = useState(() => toLocalInput(new Date(Date.now() + 24 * 3600_000)));
  const [isActive, setIsActive] = useState(true);
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!saleId) return;
    adminFlashSalesApi
      .getById(saleId)
      .then(({ sale }) => {
        setName(sale.name);
        setIsActive(sale.isActive);
        setStartsAt(toLocalInput(new Date(sale.startsAt)));
        setEndsAt(toLocalInput(new Date(sale.endsAt)));
        setRows(
          sale.items.map((i) => ({
            product: { id: i.productId, name: i.name, imageUrl: i.imageUrl },
            originalPrice: i.originalPrice,
            salePrice: String(i.salePrice),
          })),
        );
      })
      .catch((err) => setError(err instanceof ApiRequestError ? err.message : "Could not load the sale."));
  }, [saleId]);

  /** Sale price for a given percent off, rounded to a tidy figure. */
  function priceFor(original: number, pct: number) {
    const raw = original * (1 - pct / 100);
    return String(original >= 1000 ? Math.round(raw / 100) * 100 : Math.round(raw));
  }

  /** Keeps rows already set, adds rows for newly ticked products, drops unticked ones. */
  function setSelection(next: PickedProduct[]) {
    setRows((all) => {
      const byId = new Map(all.map((r) => [r.product.id, r]));
      return next.map(
        (p) =>
          byId.get(p.id) ?? {
            product: p,
            originalPrice: p.basePrice ?? 0,
            salePrice: p.basePrice ? priceFor(p.basePrice, mode === "percent" ? Number(bulkValue) || 15 : 15) : "",
          },
      );
    });
  }

  const [mode, setMode] = useState<"percent" | "price">("percent");
  const [bulkValue, setBulkValue] = useState("15");
  const [notice, setNotice] = useState<string | null>(null);
  const checkedCount = rows.filter((r) => r.checked).length;

  /** Sets prices on the ticked rows (or on every row when none are ticked). */
  function applyToRows() {
    const value = Number(bulkValue);
    if (mode === "percent" ? !(value > 0 && value < 100) : !(value > 0)) {
      return setError(mode === "percent" ? "Enter a percentage between 1 and 99." : "Enter a sale price above 0.");
    }
    setError(null);
    const targets = checkedCount > 0 ? (r: Row) => r.checked : () => true;
    let skipped = 0;
    const next = rows.map((r) => {
      if (!targets(r)) return r;
      if (mode === "percent") return r.originalPrice > 0 ? { ...r, salePrice: priceFor(r.originalPrice, value) } : r;
      // One price for all: only valid where it is below the product's normal price.
      if (r.originalPrice > 0 && value >= r.originalPrice) {
        skipped += 1;
        return r;
      }
      return { ...r, salePrice: String(value) };
    });
    setRows(next);
    setNotice(
      skipped > 0
        ? `${skipped} product(s) were left unchanged because ₦${value.toLocaleString("en-NG")} is not below their normal price.`
        : null,
    );
  }

  const toggleRow = (id: string) => setRows((all) => all.map((r) => (r.product.id === id ? { ...r, checked: !r.checked } : r)));
  const setAllChecked = (checked: boolean) => setRows((all) => all.map((r) => ({ ...r, checked })));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (rows.length === 0) return setError("Add at least one product to the sale.");
    const items = rows.map((r) => ({ productId: r.product.id, salePrice: Number(r.salePrice) }));
    if (items.some((i) => !(i.salePrice > 0))) return setError("Enter a sale price for every product.");
    const start = new Date(startsAt);
    const end = new Date(endsAt);
    if (!(end > start)) return setError("The end time must be after the start time.");
    setSaving(true);
    try {
      const body = { name: name.trim() || "Flash Sale", isActive, startsAt: start.toISOString(), endsAt: end.toISOString(), items };
      if (saleId) await adminFlashSalesApi.update(saleId, body);
      else await adminFlashSalesApi.create(body);
      router.push("/admin/flash-sales");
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
          <h2 className="font-semibold text-ink-900 dark:text-neutral-50">1. When</h2>
          <Input label="Sale name (shown on the home page)" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Starts" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
            <Input label="Ends" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4" />
            Switched on (untick to pause the sale and restore normal prices)
          </label>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-4">
          <h2 className="font-semibold text-ink-900 dark:text-neutral-50">2. Products and sale prices</h2>
          <MultiProductPicker selected={rows.map((r) => r.product)} onChange={setSelection} max={200} />
          {rows.length > 0 && (
            <div className="space-y-3 rounded-xl bg-neutral-50 p-3 dark:bg-surface-800">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <p className="font-medium">
                  {checkedCount > 0 ? `${checkedCount} of ${rows.length} selected` : `Nothing selected — changes below apply to all ${rows.length}`}
                </p>
                <div className="flex gap-3">
                  <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={() => setAllChecked(true)}>Select all</button>
                  <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={() => setAllChecked(false)}>Select none</button>
                </div>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <div className="inline-flex overflow-hidden rounded-lg border border-neutral-300 text-sm dark:border-surface-700">
                  {([["percent", "% discount"], ["price", "Fixed price"]] as const).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setMode(m);
                        setBulkValue(m === "percent" ? "15" : "");
                      }}
                      className={`px-3 py-2 ${mode === m ? "bg-brand-600 text-white" : "bg-white text-neutral-700 dark:bg-surface-900 dark:text-neutral-300"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="w-36">
                  <Input
                    label={mode === "percent" ? "% off" : "Sale price (₦)"}
                    type="number"
                    min={1}
                    value={bulkValue}
                    onChange={(e) => setBulkValue(e.target.value)}
                  />
                </div>
                <Button type="button" variant="outline" onClick={applyToRows}>
                  Apply to {checkedCount > 0 ? `${checkedCount} selected` : `all ${rows.length}`}
                </Button>
              </div>
              <p className="text-xs text-neutral-500">
                {mode === "percent"
                  ? "Each selected product gets this much off its own normal price."
                  : "Every selected product gets this same sale price (it must be below each product's normal price)."}{" "}
                You can still change any single product&apos;s price below.
              </p>
              {notice && <p className="text-xs font-medium text-warning">{notice}</p>}
            </div>
          )}
          {rows.map((r) => {
            const sale = Number(r.salePrice);
            const off = r.originalPrice > 0 && sale > 0 ? Math.round((1 - sale / r.originalPrice) * 100) : null;
            return (
              <div key={r.product.id} className="flex flex-col gap-3 rounded-xl border border-neutral-200 p-3 dark:border-surface-800 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <input
                    type="checkbox"
                    aria-label={`Select ${r.product.name}`}
                    className="h-4 w-4 shrink-0"
                    checked={!!r.checked}
                    onChange={() => toggleRow(r.product.id)}
                  />
                  <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-neutral-50">
                    {r.product.imageUrl && <Image src={r.product.imageUrl} alt="" fill sizes="48px" className="object-contain p-1" />}
                  </span>
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-sm font-medium">{r.product.name}</p>
                    {r.originalPrice > 0 && <p className="text-xs text-neutral-500">Normal price {formatPrice(r.originalPrice)}</p>}
                  </div>
                </div>
                <div className="flex items-end gap-2">
                  <div className="w-36">
                    <Input
                      label="Sale price (₦)"
                      type="number"
                      min={1}
                      value={r.salePrice}
                      onChange={(e) => setRows((all) => all.map((x) => (x.product.id === r.product.id ? { ...x, salePrice: e.target.value } : x)))}
                    />
                  </div>
                  {off !== null && off > 0 && <span className="pb-3 text-sm font-bold text-deal-600">-{off}%</span>}
                  <button type="button" className="pb-3 text-sm font-medium text-error hover:underline" onClick={() => setRows((all) => all.filter((x) => x.product.id !== r.product.id))}>
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </CardBody>
      </Card>

      <Button type="submit" isLoading={saving}>{saleId ? "Save flash sale" : "Create flash sale"}</Button>
    </form>
  );
}
