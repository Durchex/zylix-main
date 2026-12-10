"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "@/components/ui/AppLink";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { apiRequest, ApiRequestError } from "@/lib/api-client";
import { cn } from "@/lib/utils";

interface EventRow { key: string; enabled: boolean; label: string; audience: "customer" | "admin"; hint: string }
interface Settings {
  hasKey: boolean; keySource: "admin" | "env" | "none"; keyHint: string | null;
  fromName: string; fromEmail: string; usingTestSender: boolean; replyTo: string; adminNotifyEmail: string;
  enabled: boolean; events: EventRow[];
}
interface LogRow { id: string; to: string; subject: string; type: string; status: "SENT" | "FAILED" | "SKIPPED"; error: string | null; createdAt: string }
interface Logs { items: LogRow[]; total: number; page: number; pageSize: number; stats: { sent: number; failed: number; skipped: number } }

const errMsg = (e: unknown) => (e instanceof ApiRequestError ? e.message : "Something went wrong.");

function Switch({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onChange}
      className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2", on ? "bg-brand-600" : "bg-neutral-300")}>
      <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform", on ? "translate-x-[1.375rem]" : "translate-x-0.5")} />
    </button>
  );
}

export default function AdminEmailPage() {
  const [data, setData] = useState<Settings | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [clearKey, setClearKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [testTo, setTestTo] = useState("");
  const [testing, setTesting] = useState(false);
  const [testMsg, setTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [logs, setLogs] = useState<Logs | null>(null);
  const [logPage, setLogPage] = useState(1);
  const [logStatus, setLogStatus] = useState("");
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<Settings>("/admin/email/settings").then(setData).catch((e) => setError(errMsg(e)));
  }, []);

  const loadLogs = useCallback(() => {
    const qs = new URLSearchParams({ page: String(logPage) });
    if (logStatus) qs.set("status", logStatus);
    apiRequest<Logs>(`/admin/email/logs?${qs}`).then(setLogs).catch(() => undefined);
  }, [logPage, logStatus]);
  useEffect(loadLogs, [loadLogs]);

  const patch = (p: Partial<Settings>) => { setSaved(false); setData((d) => (d ? { ...d, ...p } : d)); };

  async function save() {
    if (!data) return;
    setSaving(true); setError(null); setSaved(false);
    try {
      const res = await apiRequest<Settings>("/admin/email/settings", {
        method: "PUT",
        body: {
          apiKey: apiKey || undefined, clearApiKey: clearKey || undefined,
          fromName: data.fromName, fromEmail: data.fromEmail, replyTo: data.replyTo, adminNotifyEmail: data.adminNotifyEmail,
          enabled: data.enabled, events: Object.fromEntries(data.events.map((e) => [e.key, e.enabled])),
        },
      });
      setData(res); setApiKey(""); setClearKey(false); setSaved(true);
    } catch (e) { setError(errMsg(e)); } finally { setSaving(false); }
  }

  async function sendTest() {
    setTesting(true); setTestMsg(null);
    try {
      await apiRequest("/admin/email/test", { method: "POST", body: { to: testTo } });
      setTestMsg({ ok: true, text: `Test email sent to ${testTo}.` });
      loadLogs();
    } catch (e) { setTestMsg({ ok: false, text: errMsg(e) }); loadLogs(); } finally { setTesting(false); }
  }

  if (!data) return <div className="max-w-3xl space-y-3"><Skeleton className="h-8 w-56" /><Skeleton className="h-64 w-full" /></div>;

  const customerEvents = data.events.filter((e) => e.audience === "customer");
  const adminEvents = data.events.filter((e) => e.audience === "admin");
  const toggleEvent = (key: string) => patch({ events: data.events.map((e) => (e.key === key ? { ...e, enabled: !e.enabled } : e)) });

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-900">Email &amp; notifications</h1>
          <p className="mt-1 text-sm text-neutral-500">Order updates, alerts and marketing emails, sent through Resend.</p>
        </div>
        <Link href="/admin/email/campaigns"><Button variant="outline" size="sm">Email campaigns →</Button></Link>
      </div>

      {error && <Alert variant="error">{error}</Alert>}
      {saved && <Alert variant="success">Email settings saved.</Alert>}
      {!data.hasKey && <Alert variant="error">No Resend API key yet, so no emails are being sent. Paste your key below and save.</Alert>}
      {data.hasKey && data.usingTestSender && (
        <Alert variant="warning">You&apos;re sending from Resend&apos;s test address, which only delivers to your own Resend account email. Verify your domain in Resend, then set a From address on it below so customers receive emails.</Alert>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-ink-900">Resend connection</p>
            {data.hasKey ? <Badge variant="success">Connected ({data.keySource === "admin" ? "saved here" : "from environment"}) · …{data.keyHint}</Badge> : <Badge variant="warning">Not connected</Badge>}
          </div>
        </CardHeader>
        <CardBody className="space-y-4">
          <Input label={data.hasKey ? "Replace API key" : "Resend API key"} type="password" autoComplete="off" value={apiKey}
            onChange={(e) => { setApiKey(e.target.value); setSaved(false); }}
            placeholder={data.hasKey ? "Leave blank to keep the saved key" : "re_..."}
            helperText="Create one at resend.com → API Keys. It's stored encrypted and never shown again." />
          {data.keySource === "admin" && (
            <label className="flex items-center gap-2 text-sm text-neutral-600">
              <input type="checkbox" checked={clearKey} onChange={(e) => { setClearKey(e.target.checked); setSaved(false); }} /> Remove the saved key
            </label>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="From name" value={data.fromName} onChange={(e) => patch({ fromName: e.target.value })} />
            <Input label="From email" type="email" value={data.fromEmail} onChange={(e) => patch({ fromEmail: e.target.value })} helperText="Must be on a domain verified in Resend, e.g. orders@zylixstore.online" />
            <Input label="Reply-to email" type="email" value={data.replyTo} onChange={(e) => patch({ replyTo: e.target.value })} helperText="Where customer replies go (optional)" />
            <Input label="Alerts go to" type="email" value={data.adminNotifyEmail} onChange={(e) => patch({ adminNotifyEmail: e.target.value })} helperText="Your email for new-order alerts (optional)" />
          </div>
          <div className="flex items-center justify-between gap-4 rounded-xl bg-neutral-50 p-3">
            <div>
              <p className="text-sm font-medium text-ink-900">Send emails</p>
              <p className="text-xs text-neutral-500">Master switch. Off = nothing is sent, everything is logged as skipped.</p>
            </div>
            <Switch on={data.enabled} onChange={() => patch({ enabled: !data.enabled })} label="Send emails" />
          </div>
        </CardBody>
      </Card>

      {([["Emails to customers", customerEvents], ["Alerts to you", adminEvents]] as const).map(([title, list]) => (
        <Card key={title}>
          <CardHeader><p className="font-semibold text-ink-900">{title}</p></CardHeader>
          <CardBody className="divide-y divide-neutral-200 p-0">
            {list.map((ev) => (
              <div key={ev.key} className="flex items-center justify-between gap-4 p-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink-900">{ev.label}</p>
                  <p className="text-xs text-neutral-500">{ev.hint}</p>
                </div>
                <Switch on={ev.enabled} onChange={() => toggleEvent(ev.key)} label={ev.label} />
              </div>
            ))}
          </CardBody>
        </Card>
      ))}

      <div className="flex justify-end"><Button onClick={save} isLoading={saving}>Save settings</Button></div>

      <Card>
        <CardHeader><p className="font-semibold text-ink-900">Send a test email</p></CardHeader>
        <CardBody className="space-y-3">
          <p className="text-sm text-neutral-500">Save your settings first, then check everything is wired up.</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex-1"><Input aria-label="Send test to" type="email" placeholder="you@example.com" value={testTo} onChange={(e) => setTestTo(e.target.value)} /></div>
            <Button variant="outline" onClick={sendTest} isLoading={testing} disabled={!testTo}>Send test</Button>
          </div>
          {testMsg && <Alert variant={testMsg.ok ? "success" : "error"}>{testMsg.text}</Alert>}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-ink-900">Email design</p>
            <Button size="sm" variant="outline" onClick={() => (preview ? setPreview(null) : apiRequest<{ html: string }>("/admin/email/preview").then((r) => setPreview(r.html)))}>{preview ? "Hide preview" : "Preview"}</Button>
          </div>
          <p className="mt-1 text-xs text-neutral-500">Every email uses the same branded template: your logo, a clear message, a button, and a footer with help links.</p>
        </CardHeader>
        {preview && <CardBody><iframe title="Email preview" srcDoc={preview} className="h-[560px] w-full rounded-xl border border-neutral-200" /></CardBody>}
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-ink-900">Delivery log</p>
            <select aria-label="Filter log" value={logStatus} onChange={(e) => { setLogStatus(e.target.value); setLogPage(1); }} className="h-9 rounded-lg border border-neutral-300 bg-white px-2 text-sm">
              <option value="">All</option><option value="SENT">Sent</option><option value="FAILED">Failed</option><option value="SKIPPED">Skipped</option>
            </select>
          </div>
          {logs && <p className="mt-1 text-xs text-neutral-500">Last 30 days: {logs.stats.sent} sent · {logs.stats.failed} failed · {logs.stats.skipped} skipped</p>}
        </CardHeader>
        <CardBody className="p-0">
          {!logs ? <div className="p-4"><Skeleton className="h-24 w-full" /></div> : logs.items.length === 0 ? (
            <p className="p-4 text-sm text-neutral-500">No emails yet.</p>
          ) : (
            <ul className="divide-y divide-neutral-200">
              {logs.items.map((l) => (
                <li key={l.id} className="flex flex-wrap items-start justify-between gap-2 p-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink-900">{l.subject}</p>
                    <p className="truncate text-xs text-neutral-500">{l.to} · {l.type} · {new Date(l.createdAt).toLocaleString()}</p>
                    {l.error && <p className="text-xs text-error">{l.error}</p>}
                  </div>
                  <Badge variant={l.status === "SENT" ? "success" : l.status === "FAILED" ? "error" : "neutral"}>{l.status.toLowerCase()}</Badge>
                </li>
              ))}
            </ul>
          )}
          {logs && logs.total > logs.pageSize && (
            <div className="flex items-center justify-between border-t border-neutral-200 p-3">
              <Button size="sm" variant="outline" disabled={logPage <= 1} onClick={() => setLogPage((p) => p - 1)}>Previous</Button>
              <span className="text-xs text-neutral-500">Page {logPage} of {Math.ceil(logs.total / logs.pageSize)}</span>
              <Button size="sm" variant="outline" disabled={logPage * logs.pageSize >= logs.total} onClick={() => setLogPage((p) => p + 1)}>Next</Button>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
