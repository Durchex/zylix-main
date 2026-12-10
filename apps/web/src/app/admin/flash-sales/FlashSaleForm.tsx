"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Card, CardBody } from "@/components/ui/Card";
import { ProductPicker, type PickedProduct } from "@/app/admin/offers/OfferForm";
import { adminFlashSalesApi } from "@/lib/api/admin";
import { ApiRequestError } from "@/lib/api-client";
import { formatPrice } from "@/lib/utils";

interface Row {
  product: PickedProduct;
  /** Normal price, for the percent-off hint. */
  originalPrice: number;
  salePrice: string;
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

  function addProduct(p: PickedProduct | null) {
    if (!p || rows.some((r) => r.product.id === p.id)) return;
    const original = p.basePrice ?? 0;
    setRows((all) => [...all, { product: p, originalPrice: original, salePrice: original ? String(Math.round(original * 0.85)) : "" }]);
  }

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
          <ProductPicker label="Add a product" value={null} onChange={addProduct} />
          {rows.length === 0 && <p className="text-sm text-neutral-500">No products yet.</p>}
          {rows.map((r) => {
            const sale = Number(r.salePrice);
            const off = r.originalPrice > 0 && sale > 0 ? Math.round((1 - sale / r.originalPrice) * 100) : null;
            return (
              <div key={r.product.id} className="flex flex-col gap-3 rounded-xl border border-neutral-200 p-3 dark:border-surface-800 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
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
