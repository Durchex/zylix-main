import "server-only";
import { getEnv } from "@/server/config/env";

const BRAND = "#1d4ed8";
const ACCENT = "#f97316";

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export const baseUrl = () => getEnv().APP_URL.replace(/\/$/, "");

/** Blank-line separated plain text → <p> tags (HTML-escaped, single newlines kept). */
export function paragraphs(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p style="margin:0 0 14px;line-height:1.6">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export function button(label: string, url: string): string {
  return `<p style="margin:22px 0"><a href="${escapeHtml(url)}" style="background:${ACCENT};color:#ffffff;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:10px;display:inline-block">${escapeHtml(label)}</a></p>`;
}

export function infoBox(rows: Array<[string, string]>): string {
  const tr = rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 0;color:#6b7280;font-size:14px">${escapeHtml(k)}</td><td style="padding:6px 0;text-align:right;font-weight:600;font-size:14px;color:#111827">${escapeHtml(v)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" style="background:#f3f4f6;border-radius:12px;padding:10px 16px;margin:14px 0"><tbody>${tr}</tbody></table>`;
}

export interface LayoutOptions {
  preheader?: string;
  /** Marketing emails carry an unsubscribe link; transactional ones don't need one. */
  unsubscribeUrl?: string;
}

/** Branded email shell around already-safe HTML. */
export function layout(contentHtml: string, opts: LayoutOptions = {}): string {
  const url = baseUrl();
  const pre = opts.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(opts.preheader)}</div>`
    : "";
  const unsub = opts.unsubscribeUrl
    ? `<p style="margin:10px 0 0"><a href="${escapeHtml(opts.unsubscribeUrl)}" style="color:#9ca3af">Unsubscribe</a> from marketing emails.</p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#eef2f7;font-family:Arial,Helvetica,sans-serif;color:#1f2937">${pre}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f7;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#0b1530;padding:16px 24px"><a href="${url}" style="text-decoration:none"><img src="${url}/logo.png" alt="ZylixStore" height="44" style="vertical-align:middle;border:0"><span style="color:#ffffff;font-size:20px;font-weight:800;margin-left:8px;vertical-align:middle">ZylixStore</span></a></td></tr>
<tr><td style="padding:28px 28px 8px;font-size:15px">${contentHtml}</td></tr>
<tr><td style="padding:18px 28px 26px;font-size:12px;color:#9ca3af;border-top:1px solid #f3f4f6">
<p style="margin:0">Questions? Reply to this email or WhatsApp us on +234 813 584 4656.</p>
<p style="margin:6px 0 0">ZylixStore — Electronics. Better Living.</p>${unsub}</td></tr>
</table></td></tr></table></body></html>`;
}

/** Plain-text fallback derived from HTML (for the text part of the message). */
export function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|tr|h\d)>/gi, "\n")
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/gi, "$2 ($1)")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
