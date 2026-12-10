"use client";

import { useEffect, useState } from "react";
import Link from "@/components/ui/AppLink";
import { Card, CardBody } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { Skeleton } from "@/components/ui/Skeleton";
import { apiRequest, ApiRequestError } from "@/lib/api-client";

interface Campaign { id: string; subject: string; audience: string; status: "DRAFT" | "SENDING" | "SENT"; total: number; sentCount: number; failedCount: number; createdAt: string }
export const AUDIENCE_LABEL: Record<string, string> = { ALL_CUSTOMERS: "All customers", NEWSLETTER: "Newsletter subscribers", BUYERS: "People who bought", EVERYONE: "Customers + subscribers" };

export default function CampaignsPage() {
  const [items, setItems] = useState<Campaign[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    apiRequest<{ items: Campaign[] }>("/admin/email/campaigns").then((r) => setItems(r.items)).catch((e) => setError(e instanceof ApiRequestError ? e.message : "Something went wrong."));
  }, []);

  return (
    <div className="max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-900">Email campaigns</h1>
          <p className="mt-1 text-sm text-neutral-500">Broadcast offers, news and promotions to your customers.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/email"><Button variant="outline" size="sm">Settings</Button></Link>
          <Link href="/admin/email/campaigns/new"><Button size="sm">New campaign</Button></Link>
        </div>
      </div>
      {error && <Alert variant="error" className="mt-4">{error}</Alert>}
      <div className="mt-6 space-y-3">
        {!items ? <Skeleton className="h-24 w-full" /> : items.length === 0 ? (
          <Card><CardBody className="text-sm text-neutral-500">No campaigns yet. Create your first one to email your customers.</CardBody></Card>
        ) : items.map((c) => (
          <Link key={c.id} href={`/admin/email/campaigns/${c.id}`} className="block">
            <Card><CardBody className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-medium text-ink-900">{c.subject}</p>
                <p className="text-xs text-neutral-500">{AUDIENCE_LABEL[c.audience] ?? c.audience} · {new Date(c.createdAt).toLocaleDateString()}{c.status !== "DRAFT" ? ` · ${c.sentCount} sent${c.failedCount ? `, ${c.failedCount} failed` : ""} of ${c.total}` : ""}</p>
              </div>
              <Badge variant={c.status === "SENT" ? "success" : c.status === "SENDING" ? "warning" : "neutral"}>{c.status === "DRAFT" ? "Draft" : c.status === "SENDING" ? "Sending" : "Sent"}</Badge>
            </CardBody></Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
