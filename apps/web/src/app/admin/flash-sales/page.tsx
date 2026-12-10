"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "@/components/ui/AppLink";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { Skeleton } from "@/components/ui/Skeleton";
import { adminFlashSalesApi, type AdminFlashSale } from "@/lib/api/admin";
import { ApiRequestError } from "@/lib/api-client";

const STATE_BADGE = { LIVE: "success", SCHEDULED: "info", ENDED: "neutral", OFF: "warning" } as const;
const STATE_LABEL = { LIVE: "Live now", SCHEDULED: "Scheduled", ENDED: "Ended", OFF: "Switched off" } as const;
const fmt = (iso: string) => new Date(iso).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });

export default function AdminFlashSalesPage() {
  const [sales, setSales] = useState<AdminFlashSale[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    adminFlashSalesApi
      .list()
      .then((r) => setSales(r.items))
      .catch((err) => setError(err instanceof ApiRequestError ? err.message : "Something went wrong."));
  }, []);
  useEffect(load, [load]);

  async function remove(s: AdminFlashSale) {
    if (!confirm(`Delete "${s.name}"? Prices go back to normal straight away.`)) return;
    try {
      await adminFlashSalesApi.remove(s.id);
      load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong.");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-900 dark:text-neutral-50">Flash Sales</h1>
          <p className="mt-1 max-w-xl text-sm text-neutral-500">
            Pick products, set a sale price and a start and end time. While the sale is live the products show in the
            Flash Sale section on the home page and are charged the sale price; when it ends, prices go back
            automatically.
          </p>
        </div>
        <Link href="/admin/flash-sales/new"><Button>New flash sale</Button></Link>
      </div>

      {error && <Alert variant="error" className="mt-4">{error}</Alert>}

      <div className="mt-6 space-y-3">
        {!sales && !error && <Skeleton className="h-24 w-full" />}
        {sales?.length === 0 && (
          <div className="rounded-2xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
            No flash sales yet.
          </div>
        )}
        {sales?.map((s) => (
          <div key={s.id} className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-surface-800 dark:bg-surface-900">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-ink-900 dark:text-neutral-50">{s.name}</p>
                <p className="text-xs text-neutral-500">{fmt(s.startsAt)} → {fmt(s.endsAt)}</p>
              </div>
              <Badge variant={STATE_BADGE[s.state]}>{STATE_LABEL[s.state]}</Badge>
            </div>
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
              {s.items.length} product{s.items.length === 1 ? "" : "s"}: {s.items.slice(0, 4).map((i) => i.name).join(", ")}
              {s.items.length > 4 ? "…" : ""}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href={`/admin/flash-sales/${s.id}`}><Button size="sm" variant="outline">Edit</Button></Link>
              <Button size="sm" variant="outline" onClick={() => remove(s)}>Delete</Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
