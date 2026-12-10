"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "@/components/ui/AppLink";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { Skeleton } from "@/components/ui/Skeleton";
import { adminOffersApi, type AdminOffer } from "@/lib/api/admin";
import { ApiRequestError } from "@/lib/api-client";
import { formatPrice } from "@/lib/utils";

/** Live only when switched on AND inside its start/end window — the home page applies the same rule. */
function offerState(o: { isActive: boolean; startsAt?: string | null; endsAt?: string | null }): {
  label: string;
  variant: "success" | "neutral" | "warning" | "error";
} {
  const now = Date.now();
  if (!o.isActive) return { label: "Hidden", variant: "neutral" };
  if (o.startsAt && new Date(o.startsAt).getTime() > now) {
    return { label: `Scheduled — not on the home page until ${new Date(o.startsAt).toLocaleDateString("en-NG", { day: "numeric", month: "short" })}`, variant: "warning" };
  }
  if (o.endsAt && new Date(o.endsAt).getTime() < now) return { label: "Ended", variant: "error" };
  return { label: "Live", variant: "success" };
}

export default function AdminOffersPage() {
  const [offers, setOffers] = useState<AdminOffer[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(() => {
    adminOffersApi
      .list()
      .then((res) => setOffers(res.items))
      .catch((err) => setError(err instanceof ApiRequestError ? err.message : "Something went wrong."));
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.has("created")) {
      const skipped = Number(q.get("skipped") ?? 0);
      setNotice(`Created ${q.get("created")} offer(s)${skipped ? `; skipped ${skipped} that already had one` : ""}.`);
    }
  }, []);

  async function toggle(offer: AdminOffer) {
    try {
      await adminOffersApi.update(offer.id, { isActive: !offer.isActive });
      load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong.");
    }
  }

  const isScheduled = (o: AdminOffer) => o.isActive && !!o.startsAt && new Date(o.startsAt).getTime() > Date.now();
  const scheduled = (offers ?? []).filter(isScheduled);

  /** Clears the start date so the offer shows on the home page straight away. */
  async function startNow(list: AdminOffer[]) {
    if (list.length === 0) return;
    if (list.length > 1 && !confirm(`Put ${list.length} offers on the home page right now?`)) return;
    try {
      await Promise.all(list.map((o) => adminOffersApi.update(o.id, { startsAt: null })));
      setNotice(`${list.length} offer${list.length === 1 ? " is" : "s are"} now live on the home page (it can take up to 2 minutes to refresh).`);
      load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong.");
    }
  }

  async function remove(offer: AdminOffer) {
    if (!confirm(`Delete the offer for "${offer.product.name}"?`)) return;
    try {
      await adminOffersApi.remove(offer.id);
      load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong.");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-900 dark:text-neutral-50">Special Offers</h1>
          <p className="mt-1 max-w-xl text-sm text-neutral-500">
            These slide across the top of the home page. Pick a product, add the free gifts that come with it, and
            the slide builds itself from the product&apos;s photo, name, price and description.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/offers/bulk">
            <Button variant="outline">Bulk add</Button>
          </Link>
          <Link href="/admin/offers/new">
            <Button>New offer</Button>
          </Link>
        </div>
      </div>

      {scheduled.length > 0 && (
        <Alert variant="warning" className="mt-4">
          <span className="block">
            {scheduled.length} offer{scheduled.length === 1 ? " is" : "s are"} scheduled for later, so {scheduled.length === 1 ? "it isn't" : "they aren't"} in the home-page hero yet.
          </span>
          <button type="button" onClick={() => startNow(scheduled)} className="mt-1 font-semibold underline">
            Start {scheduled.length === 1 ? "it" : "all of them"} now
          </button>
        </Alert>
      )}
      {notice && <Alert variant="success" className="mt-4">{notice}</Alert>}
      {error && <Alert variant="error" className="mt-4">{error}</Alert>}

      <div className="mt-6 space-y-3">
        {!offers && !error && <Skeleton className="h-28 w-full" />}
        {offers?.length === 0 && (
          <div className="rounded-2xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
            No special offers yet. The home page shows the standard banner until you add one.
          </div>
        )}
        {offers?.map((offer) => (
          <div key={offer.id} className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-surface-800 dark:bg-surface-900 sm:flex-row sm:items-center">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-neutral-50">
              {offer.product.imageUrl && <Image src={offer.product.imageUrl} alt="" fill sizes="80px" className="object-contain p-1" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate font-semibold text-ink-900 dark:text-neutral-50">{offer.product.name}</p>
                {(() => {
                  const st = offerState(offer);
                  return <Badge variant={st.variant}>{st.label}</Badge>;
                })()}
              </div>
              <p className="text-sm text-neutral-500">{formatPrice(Number(offer.product.basePrice), offer.product.currency)}</p>
              {(offer.startsAt || offer.endsAt) && (
                <p className="text-xs text-neutral-500">
                  {offer.startsAt ? `From ${new Date(offer.startsAt).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}` : ""}
                  {offer.startsAt && offer.endsAt ? " · " : ""}
                  {offer.endsAt ? `Until ${new Date(offer.endsAt).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}` : ""}
                </p>
              )}
              <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
                {offer.gifts.length > 0 ? `Free: ${offer.gifts.map((g) => g.name).join(", ")}` : "No free gifts attached"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {isScheduled(offer) && (
                <Button size="sm" onClick={() => startNow([offer])}>Start now</Button>
              )}
              <Button variant="outline" size="sm" onClick={() => toggle(offer)}>
                {offer.isActive ? "Hide" : "Show"}
              </Button>
              <Link href={`/admin/offers/${offer.id}`}>
                <Button variant="outline" size="sm">Edit</Button>
              </Link>
              <Button variant="outline" size="sm" onClick={() => remove(offer)}>Delete</Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
