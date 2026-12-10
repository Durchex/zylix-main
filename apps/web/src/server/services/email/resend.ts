import "server-only";

const API = "https://api.resend.com";

export interface OutgoingEmail {
  from: string;
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  reply_to?: string;
  headers?: Record<string, string>;
  tags?: Array<{ name: string; value: string }>;
}

export interface SendResult {
  ok: boolean;
  id?: string;
  error?: string;
}

async function call(apiKey: string, path: string, body: unknown): Promise<{ status: number; json: Record<string, unknown> | null }> {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  return { status: res.status, json };
}

function errorText(status: number, json: Record<string, unknown> | null): string {
  const msg = typeof json?.message === "string" ? json.message : null;
  if (status === 401 || status === 403) return msg ?? "Resend rejected the API key. Check that it's correct and has sending access.";
  if (status === 422) return msg ?? "Resend rejected the email (check the From address is on a domain you've verified in Resend).";
  if (status === 429) return "Resend rate limit reached — try again in a moment.";
  return msg ?? `Resend answered ${status}`;
}

export async function resendSend(apiKey: string, email: OutgoingEmail): Promise<SendResult> {
  try {
    const { status, json } = await call(apiKey, "/emails", email);
    if (status >= 200 && status < 300 && typeof json?.id === "string") return { ok: true, id: json.id };
    return { ok: false, error: errorText(status, json) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not reach Resend" };
  }
}

/** Up to 100 emails in one request. Returns one result per input, in order. */
export async function resendSendBatch(apiKey: string, emails: OutgoingEmail[]): Promise<SendResult[]> {
  try {
    const { status, json } = await call(apiKey, "/emails/batch", emails);
    const data = json?.data;
    if (status >= 200 && status < 300 && Array.isArray(data)) {
      return emails.map((_, i) => {
        const id = (data[i] as { id?: string } | undefined)?.id;
        return id ? { ok: true, id } : { ok: false, error: "No id returned" };
      });
    }
    const error = errorText(status, json);
    return emails.map(() => ({ ok: false, error }));
  } catch (err) {
    const error = err instanceof Error ? err.message : "Could not reach Resend";
    return emails.map(() => ({ ok: false, error }));
  }
}
