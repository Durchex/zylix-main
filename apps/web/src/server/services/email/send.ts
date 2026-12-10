import "server-only";
import { after } from "next/server";
import { EmailLog, type EmailEvent } from "@/server/models";
import { getEmailConfig } from "./config";
import { resendSend, type OutgoingEmail, type SendResult } from "./resend";
import { htmlToText } from "./templates";

export interface DeliverOptions {
  to: string;
  subject: string;
  html: string;
  /** Short label saved in the log, e.g. "orderShipped" or "test". */
  type: string;
  /** If set, the email only goes when this automatic email is switched on in admin. */
  event?: EmailEvent;
  headers?: Record<string, string>;
}

async function log(
  to: string,
  subject: string,
  type: string,
  status: "SENT" | "FAILED" | "SKIPPED",
  extra: { providerId?: string; error?: string } = {},
) {
  try {
    await EmailLog.create({ to, subject, type, status, ...extra });
  } catch (err) {
    console.error("[email] could not write log", err);
  }
}

export const formatFrom = (name: string, email: string) => `${name.replace(/[<>"]/g, "")} <${email}>`;

/** Sends one email through Resend using the admin-panel settings, and records the outcome. Never throws. */
export async function deliver(opts: DeliverOptions): Promise<SendResult & { skipped?: boolean }> {
  try {
    const cfg = await getEmailConfig();
    if (!cfg.enabled) {
      await log(opts.to, opts.subject, opts.type, "SKIPPED", { error: "Email sending is switched off" });
      return { ok: false, skipped: true, error: "Email sending is switched off" };
    }
    if (opts.event && !cfg.events[opts.event]) {
      await log(opts.to, opts.subject, opts.type, "SKIPPED", { error: "This notification is turned off" });
      return { ok: false, skipped: true, error: "This notification is turned off" };
    }
    if (!cfg.apiKey) {
      await log(opts.to, opts.subject, opts.type, "SKIPPED", { error: "No Resend API key set" });
      return { ok: false, skipped: true, error: "No Resend API key set" };
    }

    const email: OutgoingEmail = {
      from: formatFrom(cfg.fromName, cfg.fromEmail),
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
      text: htmlToText(opts.html),
      ...(cfg.replyTo ? { reply_to: cfg.replyTo } : {}),
      ...(opts.headers ? { headers: opts.headers } : {}),
    };
    const res = await resendSend(cfg.apiKey, email);
    await log(opts.to, opts.subject, opts.type, res.ok ? "SENT" : "FAILED", res.ok ? { providerId: res.id } : { error: res.error });
    return res;
  } catch (err) {
    const error = err instanceof Error ? err.message : "Email failed";
    console.error("[email] deliver failed", err);
    await log(opts.to, opts.subject, opts.type, "FAILED", { error });
    return { ok: false, error };
  }
}

/**
 * Runs an email task after the HTTP response has gone out (so checkout isn't slowed down),
 * falling back to a plain detached promise outside a request (scripts, cron).
 */
export function inBackground(task: () => Promise<unknown>): void {
  const run = () => task().catch((err) => console.error("[email] background task failed", err));
  try {
    after(run);
  } catch {
    void run();
  }
}
