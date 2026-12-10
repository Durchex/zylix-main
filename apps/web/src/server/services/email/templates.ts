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
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0"><tr><td style="background:${ACCENT};border-radius:10px"><a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 28px;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;font-family:Arial,Helvetica,sans-serif">${escapeHtml(label)}</a></td></tr></table>`;
}

export function infoBox(rows: Array<[string, string]>): string {
  const tr = rows
    .map(
      ([k, v], i) =>
        `<tr><td style="padding:9px 0;${i ? "border-top:1px solid #e5e7eb;" : ""}color:#6b7280;font-size:14px">${escapeHtml(k)}</td><td style="padding:9px 0;${i ? "border-top:1px solid #e5e7eb;" : ""}text-align:right;font-weight:700;font-size:14px;color:#111827">${escapeHtml(v)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:12px;margin:16px 0"><tbody><tr><td style="padding:6px 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tbody>${tr}</tbody></table></td></tr></tbody></table>`;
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
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px">${escapeHtml(opts.preheader)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>`
    : "";
  const unsub = opts.unsubscribeUrl
    ? `<p style="margin:12px 0 0"><a href="${escapeHtml(opts.unsubscribeUrl)}" style="color:#9ca3af;text-decoration:underline">Unsubscribe</a> from marketing emails.</p>`
    : "";
  const body = contentHtml.replace(/<h2 style="/g, '<h2 style="font-size:22px;line-height:1.3;font-family:Arial,Helvetica,sans-serif;');
  const link = (label: string, href: string) => `<a href="${href}" style="color:#475569;text-decoration:none;font-weight:600">${label}</a>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>ZylixStore</title></head>
<body style="margin:0;padding:0;background:#eef2f7;font-family:Arial,Helvetica,sans-serif;color:#1f2937;-webkit-text-size-adjust:100%">${pre}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f7"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
<tr><td style="background:#ffffff;border-radius:16px 16px 0 0;padding:20px 28px;border-bottom:4px solid ${ACCENT}" align="left"><a href="${url}" style="text-decoration:none"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="padding-right:10px"><img src="${url}/logo.png" alt="" height="48" style="display:block;height:48px;width:auto;border:0"></td><td style="font-size:24px;font-weight:800;color:#0b1530;font-family:Arial,Helvetica,sans-serif;letter-spacing:-0.5px">ZylixStore</td></tr></table></a></td></tr>
<tr><td style="background:#ffffff;padding:30px 28px 10px;font-size:15px;line-height:1.6;color:#374151">${body}</td></tr>
<tr><td style="background:#ffffff;padding:0 28px 28px"><p style="margin:18px 0 0;padding-top:16px;border-top:1px solid #f1f5f9;font-size:13px;color:#6b7280;line-height:1.6">Need help? Just reply to this email or WhatsApp us on <a href="https://wa.me/2348135844656" style="color:${BRAND};text-decoration:none;font-weight:600">0813 584 4656</a>.</p></td></tr>
<tr><td style="background:#0b1530;border-radius:0 0 16px 16px;padding:22px 28px;font-size:12px;line-height:1.7;color:#94a3b8" align="center">
<p style="margin:0 0 8px;color:#e2e8f0;font-weight:700;font-size:13px">ZylixStore — Electronics. Better Living.</p>
<p style="margin:0">${link("Shop", `${url}/shop`).replace("#475569", "#cbd5e1")} &nbsp;·&nbsp; ${link("Track order", `${url}/support/order-tracking`).replace("#475569", "#cbd5e1")} &nbsp;·&nbsp; ${link("My account", `${url}/account`).replace("#475569", "#cbd5e1")}</p>
<p style="margin:10px 0 0">Original products · Warranty · Fast delivery</p>${unsub}
</td></tr>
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
