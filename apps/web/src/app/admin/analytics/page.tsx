"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "@/components/ui/AppLink";
import { Card, CardBody } from "@/components/ui/Card";
import { Alert } from "@/components/ui/Alert";
import { Skeleton } from "@/components/ui/Skeleton";
import { adminAnalyticsApi, type AnalyticsReport } from "@/lib/api/admin";
import { ApiRequestError } from "@/lib/api-client";
import { formatPrice } from "@/lib/utils";

const RANGES = [
  { days: 1, label: "24 hours" },
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
];

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Card>
      <CardBody>
        <p className="text-sm text-neutral-500">{label}</p>
        <p className="mt-1 text-2xl font-bold text-ink-900 dark:text-neutral-50">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-neutral-400">{hint}</p>}
      </CardBody>
    </Card>
  );
}

function ProductRow({ p, metric, sub }: { p: { name: string; slug: string | null; imageUrl: string | null }; metric: string; sub: string }) {
  const inner = (
    <>
      <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-neutral-50">
        {p.imageUrl && <Image src={p.imageUrl} alt="" fill sizes="40px" className="object-contain" />}
      </span>
      <span className="line-clamp-2 min-w-0 flex-1 text-sm">{p.name}</span>
      <span className="text-right">
        <span className="block text-sm font-bold text-ink-900 dark:text-neutral-50">{metric}</span>
        <span className="block text-[11px] text-neutral-400">{sub}</span>
      </span>
    </>
  );
  return p.slug ? (
    <Link href={`/products/${p.slug}`} className="flex items-center gap-3 py-2 hover:opacity-80">{inner}</Link>
  ) : (
    <div className="flex items-center gap-3 py-2">{inner}</div>
  );
}

export default function AdminAnalyticsPage() {
  const [days, setDays] = useState(7);
  const [report, setReport] = useState<AnalyticsReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setReport(null);
    adminAnalyticsApi
      .report(days)
      .then((r) => !cancelled && (setReport(r), setError(null)))
      .catch((err) => !cancelled && setError(err instanceof ApiRequestError ? err.message : "Something went wrong."));
    return () => {
      cancelled = true;
    };
  }, [days]);

  const maxVisitors = Math.max(1, ...(report?.daily.map((d) => d.visitors) ?? [1]));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-ink-900 dark:text-neutral-50">Analytics</h1>
        <div className="inline-flex overflow-hidden rounded-lg border border-neutral-300 text-sm dark:border-surface-700">
          {RANGES.map((r) => (
            <button
              key={r.days}
              onClick={() => setDays(r.days)}
              className={`px-3 py-1.5 ${days === r.days ? "bg-brand-600 text-white" : "bg-white text-neutral-700 dark:bg-surface-900 dark:text-neutral-300"}`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-xs text-neutral-500">Counts real shoppers only — your own admin visits and search-engine bots are left out.</p>

      {error && <Alert variant="error" className="mt-4">{error}</Alert>}
      {!report && !error && (
        <div className="mt-6 grid gap-4 sm:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      )}

      {report && (
        <div className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Visitors" value={report.visitors} hint={`last ${RANGES.find((r) => r.days === days)?.label}`} />
            <Stat label="Visitors today" value={report.visitorsToday} />
            <Stat label="Page views" value={report.pageViews} />
            <Stat
              label="Abandoned carts"
              value={report.abandonedCarts.length + report.guestAbandoned.carts}
              hint={`${report.abandonedCarts.length} with contact details`}
            />
          </div>

          <Card>
            <CardBody>
              <h2 className="font-semibold text-ink-900 dark:text-neutral-50">Visitors per day</h2>
              {report.daily.length === 0 ? (
                <p className="mt-3 text-sm text-neutral-500">No visits recorded yet. Data starts collecting from now.</p>
              ) : (
                <div className="mt-4 flex h-36 items-end gap-1 overflow-x-auto">
                  {report.daily.map((d) => (
                    <div key={d.date} className="group flex min-w-[14px] flex-1 flex-col items-center justify-end" title={`${d.date}: ${d.visitors} visitors, ${d.pageViews} page views`}>
                      <span className="mb-1 text-[10px] text-neutral-400">{d.visitors}</span>
                      <div className="w-full rounded-t bg-brand-500 group-hover:bg-brand-600" style={{ height: `${Math.max(4, (d.visitors / maxVisitors) * 100)}px` }} />
                      <span className="mt-1 text-[9px] text-neutral-400">{d.date.slice(5)}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardBody>
                <h2 className="font-semibold text-ink-900 dark:text-neutral-50">Most viewed products</h2>
                <div className="mt-2 divide-y divide-neutral-100 dark:divide-surface-800">
                  {report.topViewed.length === 0 && <p className="py-3 text-sm text-neutral-500">Nothing yet.</p>}
                  {report.topViewed.map((p) => (
                    <ProductRow key={p.id} p={p} metric={`${p.views} views`} sub={`${p.visitors} visitors`} />
                  ))}
                </div>
              </CardBody>
            </Card>
            <Card>
              <CardBody>
                <h2 className="font-semibold text-ink-900 dark:text-neutral-50">Most added to cart</h2>
                <div className="mt-2 divide-y divide-neutral-100 dark:divide-surface-800">
                  {report.topCarted.length === 0 && <p className="py-3 text-sm text-neutral-500">Nothing yet.</p>}
                  {report.topCarted.map((p) => (
                    <ProductRow key={p.id} p={p} metric={`${p.adds} adds`} sub={`${p.visitors} visitors`} />
                  ))}
                </div>
              </CardBody>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardBody>
                <h2 className="font-semibold text-ink-900 dark:text-neutral-50">Top pages</h2>
                <ul className="mt-2 divide-y divide-neutral-100 text-sm dark:divide-surface-800">
                  {report.topPages.map((p) => (
                    <li key={p.path} className="flex justify-between gap-3 py-2">
                      <span className="min-w-0 truncate">{p.path}</span>
                      <span className="font-semibold">{p.views}</span>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
            <Card>
              <CardBody>
                <h2 className="font-semibold text-ink-900 dark:text-neutral-50">Where visitors come from</h2>
                <ul className="mt-2 divide-y divide-neutral-100 text-sm dark:divide-surface-800">
                  {report.topReferrers.length === 0 && <li className="py-2 text-neutral-500">Mostly direct visits so far.</li>}
                  {report.topReferrers.map((r) => (
                    <li key={r.referrer} className="flex justify-between gap-3 py-2">
                      <span className="min-w-0 truncate">{r.referrer}</span>
                      <span className="font-semibold">{r.visits}</span>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardBody>
              <h2 className="font-semibold text-ink-900 dark:text-neutral-50">Abandoned carts — people to follow up</h2>
              <p className="mt-1 text-xs text-neutral-500">
                Signed-in shoppers who put items in their cart, left an hour or more ago, and haven&apos;t ordered since.
                {report.guestAbandoned.carts > 0 &&
                  ` Plus ${report.guestAbandoned.carts} guest cart(s) worth ${formatPrice(report.guestAbandoned.value)} — they hadn't signed in, so there's no contact to reach.`}
              </p>
              {report.abandonedCarts.length === 0 ? (
                <p className="mt-4 text-sm text-neutral-500">None right now.</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {report.abandonedCarts.map((c) => {
                    const summary = c.items.map((i) => `${i.quantity}× ${i.name}`).join(", ");
                    const msg = `Hi ${c.name.split(" ")[0] || "there"}, you left ${summary} in your ZylixStore cart. Need any help completing your order?`;
                    const phone = c.phone?.replace(/[^\d]/g, "").replace(/^0/, "234");
                    return (
                      <div key={c.id} className="rounded-xl border border-neutral-200 p-3 dark:border-surface-800">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-ink-900 dark:text-neutral-50">{c.name}</p>
                            <p className="break-all text-xs text-neutral-500">{c.email}{c.phone ? ` · ${c.phone}` : ""}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold">{formatPrice(c.total)}</p>
                            <p className="text-[11px] text-neutral-400">{new Date(c.updatedAt).toLocaleString("en-NG")}</p>
                          </div>
                        </div>
                        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">{summary}</p>
                        <div className="mt-3 flex flex-wrap gap-2 text-sm">
                          <a className="rounded-lg border border-neutral-300 px-3 py-1.5 font-medium hover:bg-neutral-50 dark:border-surface-700" href={`mailto:${c.email}?subject=${encodeURIComponent("You left something in your cart")}&body=${encodeURIComponent(msg)}`}>
                            Email
                          </a>
                          {phone && (
                            <a className="rounded-lg bg-green-600 px-3 py-1.5 font-medium text-white hover:bg-green-700" target="_blank" rel="noreferrer" href={`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`}>
                              WhatsApp
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}
