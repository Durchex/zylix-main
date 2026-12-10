"use client";

import { use, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { apiRequest, ApiRequestError, uploadFile } from "@/lib/api-client";

interface Campaign {
  id: string; subject: string; preheader: string; body: string; imageUrl: string; ctaLabel: string; ctaUrl: string;
  audience: string; status: "DRAFT" | "SENDING" | "SENT"; total: number; cursor: number; sentCount: number; failedCount: number;
}
const BLANK: Omit<Campaign, "id"> = { subject: "", preheader: "", body: "Hi {{firstName}},\n\n", imageUrl: "", ctaLabel: "Shop now", ctaUrl: "https://www.zylixstore.online/shop", audience: "ALL_CUSTOMERS", status: "DRAFT", total: 0, cursor: 0, sentCount: 0, failedCount: 0 };
const AUDIENCES = [
  ["ALL_CUSTOMERS", "All customers (registered accounts)"],
  ["BUYERS", "People who have bought from you"],
  ["NEWSLETTER", "Newsletter subscribers"],
  ["EVERYONE", "Customers + newsletter subscribers"],
];
const errMsg = (e: unknown) => (e instanceof ApiRequestError ? e.message : "Something went wrong.");

export default function CampaignEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const isNew = id === "new";
  const router = useRouter();
  const [c, setC] = useState<Omit<Campaign, "id"> | null>(isNew ? BLANK : null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState<"" | "save" | "send" | "test" | "upload">("");
  const [count, setCount] = useState<number | null>(null);
  const [testTo, setTestTo] = useState("");
  const [progress, setProgress] = useState<{ sent: number; failed: number; total: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isNew) return;
    apiRequest<{ campaign: Campaign }>(`/admin/email/campaigns/${id}`).then((r) => setC(r.campaign)).catch((e) => setError(errMsg(e)));
  }, [id, isNew]);

  const audience = c?.audience;
  useEffect(() => {
    if (!audience) return;
    setCount(null);
    apiRequest<{ count: number }>(`/admin/email/audience?audience=${audience}`).then((r) => setCount(r.count)).catch(() => undefined);
  }, [audience]);

  if (!c) return <div className="max-w-3xl space-y-3"><Skeleton className="h-8 w-56" /><Skeleton className="h-64 w-full" />{error && <Alert variant="error">{error}</Alert>}</div>;

  const locked = c.status !== "DRAFT";
  const set = (p: Partial<typeof c>) => { setInfo(null); setC({ ...c, ...p }); };
  const payload = { subject: c.subject, preheader: c.preheader, body: c.body, imageUrl: c.imageUrl, ctaLabel: c.ctaLabel, ctaUrl: c.ctaUrl, audience: c.audience };

  async function save(): Promise<string | null> {
    setBusy("save"); setError(null);
    try {
      if (isNew) {
        const r = await apiRequest<{ campaign: Campaign }>("/admin/email/campaigns", { method: "POST", body: payload });
        return r.campaign.id;
      }
      const r = await apiRequest<{ campaign: Campaign }>(`/admin/email/campaigns/${id}`, { method: "PUT", body: payload });
      setC(r.campaign); return r.campaign.id;
    } catch (e) { setError(errMsg(e)); return null; } finally { setBusy(""); }
  }

  async function onSave() {
    const savedId = await save();
    if (!savedId) return;
    if (isNew) router.replace(`/admin/email/campaigns/${savedId}`); else setInfo("Draft saved.");
  }

  async function onTest() {
    const savedId = await save();
    if (!savedId) return;
    setBusy("test");
    try {
      await apiRequest(`/admin/email/campaigns/${savedId}/test`, { method: "POST", body: { to: testTo } });
      setInfo(`Test sent to ${testTo}.`);
      if (isNew) router.replace(`/admin/email/campaigns/${savedId}`);
    } catch (e) { setError(errMsg(e)); } finally { setBusy(""); }
  }

  async function onSend() {
    if (!confirm(`Send this email to ${count ?? "everyone in"} ${count === null ? "the" : ""} audience now? This can't be undone.`)) return;
    const savedId = await save();
    if (!savedId) return;
    setBusy("send"); setError(null);
    try {
      let done = false;
      while (!done) {
        const r = await apiRequest<{ campaign: Campaign; done: boolean }>(`/admin/email/campaigns/${savedId}/send`, { method: "POST" });
        setC(r.campaign); setProgress({ sent: r.campaign.sentCount, failed: r.campaign.failedCount, total: r.campaign.total });
        done = r.done;
      }
      setInfo("Campaign finished sending.");
      if (isNew) router.replace(`/admin/email/campaigns/${savedId}`);
    } catch (e) { setError(errMsg(e)); } finally { setBusy(""); }
  }

  async function onUpload(file: File | undefined) {
    if (!file) return;
    setBusy("upload"); setError(null);
    try { const r = await uploadFile("/admin/uploads", file); set({ imageUrl: r.url }); } catch (e) { setError(errMsg(e)); } finally { setBusy(""); }
  }

  async function onDelete() {
    if (!confirm("Delete this campaign?")) return;
    try { await apiRequest(`/admin/email/campaigns/${id}`, { method: "DELETE" }); router.push("/admin/email/campaigns"); } catch (e) { setError(errMsg(e)); }
  }

  const previewBody = c.body.replace(/\{\{\s*firstName\s*\}\}/gi, "Ada");

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight text-ink-900">{isNew ? "New campaign" : locked ? "Campaign" : "Edit campaign"}</h1>
        {locked && <Badge variant={c.status === "SENT" ? "success" : "warning"}>{c.status === "SENT" ? "Sent" : "Sending"}</Badge>}
      </div>
      {error && <Alert variant="error">{error}</Alert>}
      {info && <Alert variant="success">{info}</Alert>}
      {locked && (
        <Alert variant={c.status === "SENT" ? "success" : "warning"}>
          {c.sentCount} delivered{c.failedCount ? `, ${c.failedCount} failed` : ""} of {c.total}.
          {c.status === "SENDING" && " Sending was interrupted — press Continue sending to finish."}
        </Alert>
      )}
      {progress && busy === "send" && <Alert variant="info">Sending… {progress.sent + progress.failed} of {progress.total}. Keep this page open.</Alert>}

      <Card>
        <CardHeader><p className="font-semibold text-ink-900">Message</p></CardHeader>
        <CardBody className="space-y-4">
          <Input label="Subject" value={c.subject} disabled={locked} onChange={(e) => set({ subject: e.target.value })} />
          <Input label="Preview text (optional)" value={c.preheader} disabled={locked} onChange={(e) => set({ preheader: e.target.value })} helperText="The grey snippet shown after the subject in the inbox" />
          <Textarea label="Message" rows={9} value={c.body} disabled={locked} onChange={(e) => set({ body: e.target.value })} helperText="Leave a blank line between paragraphs. {{firstName}} becomes each customer's first name." />
          <div>
            <p className="mb-1 text-sm font-medium text-ink-900">Banner image (optional)</p>
            {c.imageUrl && <img src={c.imageUrl} alt="" className="mb-2 max-h-40 rounded-lg border border-neutral-200" />}
            {!locked && (
              <div className="flex gap-2">
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onUpload(e.target.files?.[0])} />
                <Button type="button" size="sm" variant="outline" isLoading={busy === "upload"} onClick={() => fileRef.current?.click()}>{c.imageUrl ? "Change image" : "Upload image"}</Button>
                {c.imageUrl && <Button type="button" size="sm" variant="ghost" onClick={() => set({ imageUrl: "" })}>Remove</Button>}
              </div>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Button text (optional)" value={c.ctaLabel} disabled={locked} onChange={(e) => set({ ctaLabel: e.target.value })} />
            <Input label="Button link" value={c.ctaUrl} disabled={locked} onChange={(e) => set({ ctaUrl: e.target.value })} placeholder="https://" />
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader><p className="font-semibold text-ink-900">Who gets it</p></CardHeader>
        <CardBody className="space-y-3">
          <select aria-label="Audience" value={c.audience} disabled={locked} onChange={(e) => set({ audience: e.target.value })} className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm">
            {AUDIENCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <p className="text-sm text-neutral-500">{count === null ? "Counting…" : <><strong className="text-ink-900">{count}</strong> {count === 1 ? "person" : "people"} will receive this</>}. People who unsubscribed are always left out.</p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader><p className="font-semibold text-ink-900">Preview</p></CardHeader>
        <CardBody>
          <div className="mx-auto max-w-[560px] overflow-hidden rounded-xl border border-neutral-200">
            <div className="bg-[#0b1530] px-5 py-3 text-lg font-extrabold text-white">ZylixStore</div>
            <div className="space-y-3 p-5 text-sm text-neutral-800">
              {c.imageUrl && <img src={c.imageUrl} alt="" className="w-full rounded-lg" />}
              {previewBody.split(/\n{2,}/).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}
              {c.ctaLabel && c.ctaUrl && <span className="inline-block rounded-lg bg-brand-600 px-5 py-2.5 font-semibold text-white">{c.ctaLabel}</span>}
            </div>
            <p className="border-t border-neutral-100 p-4 text-xs text-neutral-400">Unsubscribe link is added automatically.</p>
          </div>
        </CardBody>
      </Card>

      {!locked && (
        <Card>
          <CardHeader><p className="font-semibold text-ink-900">Send a test first</p></CardHeader>
          <CardBody className="flex flex-col gap-2 sm:flex-row">
            <div className="flex-1"><Input aria-label="Test email" type="email" placeholder="you@example.com" value={testTo} onChange={(e) => setTestTo(e.target.value)} /></div>
            <Button variant="outline" onClick={onTest} isLoading={busy === "test"} disabled={!testTo || !c.subject || !c.body}>Send test</Button>
          </CardBody>
        </Card>
      )}

      <div className="flex flex-wrap justify-between gap-2">
        <div>{!isNew && c.status !== "SENDING" && <Button variant="ghost" onClick={onDelete}>Delete</Button>}</div>
        <div className="flex gap-2">
          {!locked && <Button variant="outline" onClick={onSave} isLoading={busy === "save"}>Save draft</Button>}
          {c.status !== "SENT" && <Button onClick={onSend} isLoading={busy === "send"} disabled={!c.subject || !c.body || count === 0}>{c.status === "SENDING" ? "Continue sending" : "Send now"}</Button>}
        </div>
      </div>
    </div>
  );
}
