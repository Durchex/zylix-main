"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "@/components/ui/AppLink";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { Skeleton } from "@/components/ui/Skeleton";
import { ProductPicker, type PickedProduct } from "@/app/admin/offers/OfferForm";
import {
  adminProductRequestsApi,
  type AdminProductRequest,
  type ProductRequestStatus,
} from "@/lib/api/admin";
import { ApiRequestError } from "@/lib/api-client";

const TABS: Array<{ key: ProductRequestStatus | "ALL"; label: string }> = [
  { key: "ALL", label: "All" },
  { key: "NEW", label: "New" },
  { key: "SEARCHING", label: "Searching" },
  { key: "FOUND", label: "Found" },
  { key: "UNAVAILABLE", label: "Unavailable" },
];
const BADGE: Record<ProductRequestStatus, "info" | "warning" | "success" | "neutral"> = {
  NEW: "info",
  SEARCHING: "warning",
  FOUND: "success",
  UNAVAILABLE: "neutral",
};

function originUrl(path: string) {
  return typeof window === "undefined" ? path : `${window.location.origin}${path}`;
}

/** The follow-up message the admin sends, written to match the request's status. */
function messageFor(r: AdminProductRequest): string {
  const first = r.name.split(" ")[0] || "there";
  if (r.status === "FOUND" && r.linkedProduct) {
    return `Hi ${first}, good news! The product you requested ("${r.productName}") is now available on ZylixStore: ${originUrl(`/products/${r.linkedProduct.slug}`)}`;
  }
  if (r.status === "UNAVAILABLE") {
    return `Hi ${first}, thanks for requesting "${r.productName}". Unfortunately we couldn't source it right now. We'd be happy to suggest a similar product — just reply to this message.`;
  }
  return `Hi ${first}, we've received your request for "${r.productName}" and we've started searching for it. We'll give you feedback as soon as we find it.`;
}

function RequestCard({ r, onChange }: { r: AdminProductRequest; onChange: (msg?: string) => void }) {
  const [picking, setPicking] = useState(false);
  const [note, setNote] = useState(r.adminNote ?? "");
  const [busy, setBusy] = useState(false);

  async function patch(body: Record<string, unknown>) {
    setBusy(true);
    try {
      await adminProductRequestsApi.update(r.id, body);
      onChange();
    } catch (err) {
      onChange(err instanceof ApiRequestError ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Delete this request?")) return;
    try {
      await adminProductRequestsApi.remove(r.id);
      onChange();
    } catch (err) {
      onChange(err instanceof ApiRequestError ? err.message : "Something went wrong.");
    }
  }

  const msg = messageFor(r);
  const wa = r.phone.replace(/[^\d]/g, "").replace(/^0/, "234");
  const markTold = () => !r.notifiedAt && patch({ notified: true });

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-surface-800 dark:bg-surface-900">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words font-semibold text-ink-900 dark:text-neutral-50">{r.productName}</p>
          <p className="text-xs text-neutral-400">{new Date(r.createdAt).toLocaleString("en-NG")}</p>
        </div>
        <div className="flex items-center gap-2">
          {r.notifiedAt && <Badge variant="success">Customer told</Badge>}
          <Badge variant={BADGE[r.status]}>{r.status.charAt(0) + r.status.slice(1).toLowerCase()}</Badge>
        </div>
      </div>

      {r.details && <p className="mt-2 whitespace-pre-line break-words text-sm text-neutral-600 dark:text-neutral-400">{r.details}</p>}

      <p className="mt-3 text-sm">
        <span className="font-medium">{r.name}</span> ·{" "}
        <a className="break-all text-brand-600 hover:underline" href={`mailto:${r.email}`}>{r.email}</a> ·{" "}
        <a className="text-brand-600 hover:underline" href={`tel:${r.phone}`}>{r.phone}</a>
      </p>

      {r.linkedProduct && (
        <Link href={`/products/${r.linkedProduct.slug}`} className="mt-3 flex items-center gap-3 rounded-xl bg-success-subtle p-2 text-sm">
          <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-white">
            {r.linkedProduct.imageUrl && <Image src={r.linkedProduct.imageUrl} alt="" fill sizes="40px" className="object-contain" />}
          </span>
          <span className="min-w-0 flex-1 truncate">Added to the site: <strong>{r.linkedProduct.name}</strong></span>
        </Link>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {r.status !== "SEARCHING" && r.status !== "FOUND" && (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => patch({ status: "SEARCHING" })}>Start searching</Button>
        )}
        {r.status !== "UNAVAILABLE" && r.status !== "FOUND" && (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => patch({ status: "UNAVAILABLE" })}>Can&apos;t source</Button>
        )}
        <Link href="/admin/catalog/products/new"><Button size="sm" variant="outline">+ Add product to site</Button></Link>
        <Button size="sm" variant="outline" onClick={() => setPicking((p) => !p)}>
          {r.linkedProduct ? "Change linked product" : "Link added product"}
        </Button>
        <Button size="sm" variant="outline" onClick={remove}>Delete</Button>
      </div>

      {picking && (
        <div className="mt-3 max-w-md">
          <ProductPicker
            label="Product that satisfies this request"
            value={null}
            onChange={(p: PickedProduct | null) => {
              if (p) {
                setPicking(false);
                void patch({ linkedProductId: p.id, status: "FOUND", notified: false });
              }
            }}
          />
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => note !== (r.adminNote ?? "") && patch({ adminNote: note || null })}
          placeholder="Private note (not shown to the customer)"
          maxLength={500}
          className="h-9 min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-3 text-sm dark:border-surface-700 dark:bg-surface-900"
        />
      </div>

      <div className="mt-3 rounded-xl bg-neutral-50 p-3 dark:bg-surface-800">
        <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Message to the customer</p>
        <p className="mt-1 break-words text-sm text-neutral-700 dark:text-neutral-300">{msg}</p>
        <div className="mt-2 flex flex-wrap gap-2 text-sm">
          <a onClick={markTold} target="_blank" rel="noreferrer" href={`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`} className="rounded-lg bg-green-600 px-3 py-1.5 font-medium text-white hover:bg-green-700">
            WhatsApp
          </a>
          <a onClick={markTold} href={`mailto:${r.email}?subject=${encodeURIComponent(`Your ZylixStore request: ${r.productName}`)}&body=${encodeURIComponent(msg)}`} className="rounded-lg border border-neutral-300 px-3 py-1.5 font-medium hover:bg-white dark:border-surface-700">
            Email
          </a>
        </div>
      </div>
    </div>
  );
}

export default function AdminRequestsPage() {
  const [tab, setTab] = useState<ProductRequestStatus | "ALL">("ALL");
  const [items, setItems] = useState<AdminProductRequest[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    adminProductRequestsApi
      .list(tab === "ALL" ? {} : { status: tab })
      .then((res) => {
        setItems(res.items);
        setCounts(res.counts);
      })
      .catch((err) => setError(err instanceof ApiRequestError ? err.message : "Something went wrong."));
  }, [tab]);

  useEffect(() => {
    setItems(null);
    load();
  }, [load]);

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-ink-900 dark:text-neutral-50">Product requests</h1>
      <p className="mt-1 max-w-xl text-sm text-neutral-500">
        Products shoppers asked for that the store doesn&apos;t list. Find the product, add it to the site, link it here,
        then tell the customer.
      </p>

      <div className="mt-4 flex gap-1 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium ${tab === t.key ? "bg-brand-600 text-white" : "bg-neutral-100 text-neutral-700 dark:bg-surface-800 dark:text-neutral-300"}`}
          >
            {t.label} ({t.key === "ALL" ? total : (counts[t.key] ?? 0)})
          </button>
        ))}
      </div>

      {error && <Alert variant="error" className="mt-4">{error}</Alert>}

      <div className="mt-4 space-y-3">
        {!items && !error && <Skeleton className="h-32 w-full" />}
        {items?.length === 0 && (
          <div className="rounded-2xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
            No requests here yet.
          </div>
        )}
        {items?.map((r) => (
          <RequestCard
            key={`${r.id}-${r.status}-${r.notifiedAt}-${r.linkedProduct?.id}`}
            r={r}
            onChange={(msg) => {
              setError(msg ?? null);
              load();
            }}
          />
        ))}
      </div>
    </div>
  );
}
