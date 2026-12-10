import "server-only";
import { z } from "zod";
import { encryptSecret } from "@/server/lib/crypto";
import { EmailLog, EmailSetting, EMAIL_EVENTS, type EmailEvent } from "@/server/models";
import { getEmailConfig } from "./config";

export const EVENT_LABELS: Record<EmailEvent, { label: string; audience: "customer" | "admin"; hint: string }> = {
  welcome: { label: "Welcome email", audience: "customer", hint: "When someone creates an account" },
  orderPlaced: { label: "Order received", audience: "customer", hint: "Right after checkout (with bank details for transfers)" },
  receiptReceived: { label: "Receipt received", audience: "customer", hint: "When they upload a bank-transfer receipt" },
  paymentConfirmed: { label: "Payment confirmed", audience: "customer", hint: "When the order is marked paid" },
  orderProcessing: { label: "Order being prepared", audience: "customer", hint: "Status changed to Processing" },
  orderShipped: { label: "Order shipped", audience: "customer", hint: "Status changed to Shipped (with tracking)" },
  orderDelivered: { label: "Order delivered", audience: "customer", hint: "Status changed to Delivered" },
  orderCancelled: { label: "Cancelled / refunded", audience: "customer", hint: "Order cancelled or refunded" },
  receiptRejected: { label: "Receipt rejected", audience: "customer", hint: "You reject a receipt, with your reason" },
  productRequestFound: { label: "Requested product found", audience: "customer", hint: "A product request is marked Found" },
  adminNewOrder: { label: "New order alert", audience: "admin", hint: "Sent to the notification address below" },
  adminReceiptUploaded: { label: "Receipt uploaded alert", audience: "admin", hint: "Sent to the notification address below" },
};

export const updateEmailSettingsSchema = z.object({
  /** Empty/undefined keeps the saved key. */
  apiKey: z.string().trim().max(200).optional(),
  clearApiKey: z.boolean().optional(),
  fromName: z.string().trim().max(80).optional(),
  fromEmail: z.string().trim().email("Enter a valid From email").max(200).optional().or(z.literal("")),
  replyTo: z.string().trim().email("Enter a valid reply-to email").max(200).optional().or(z.literal("")),
  adminNotifyEmail: z.string().trim().email("Enter a valid notification email").max(200).optional().or(z.literal("")),
  enabled: z.boolean().optional(),
  events: z.record(z.string(), z.boolean()).optional(),
});

export const emailSettingsService = {
  async get() {
    const cfg = await getEmailConfig();
    const doc = await EmailSetting.findOne({ key: "default" }).lean<{ apiKeyHint?: string | null }>();
    return {
      hasKey: !!cfg.apiKey,
      keySource: cfg.keySource,
      keyHint: cfg.keySource === "admin" ? (doc?.apiKeyHint ?? null) : cfg.apiKey ? cfg.apiKey.slice(-4) : null,
      fromName: cfg.fromName,
      fromEmail: cfg.fromEmail,
      usingTestSender: cfg.fromEmail.endsWith("@resend.dev"),
      replyTo: cfg.replyTo ?? "",
      adminNotifyEmail: cfg.adminNotifyEmail ?? "",
      enabled: cfg.enabled,
      events: EMAIL_EVENTS.map((key) => ({ key, enabled: cfg.events[key], ...EVENT_LABELS[key] })),
    };
  },

  async update(input: z.infer<typeof updateEmailSettingsSchema>) {
    const set: Record<string, unknown> = {};
    if (input.clearApiKey) {
      set.apiKeyEnc = null;
      set.apiKeyHint = null;
    } else if (input.apiKey) {
      set.apiKeyEnc = encryptSecret(input.apiKey);
      set.apiKeyHint = input.apiKey.slice(-4);
    }
    if (input.fromName !== undefined) set.fromName = input.fromName || null;
    if (input.fromEmail !== undefined) set.fromEmail = input.fromEmail || null;
    if (input.replyTo !== undefined) set.replyTo = input.replyTo || null;
    if (input.adminNotifyEmail !== undefined) set.adminNotifyEmail = input.adminNotifyEmail || null;
    if (input.enabled !== undefined) set.enabled = input.enabled;
    if (input.events) {
      for (const [k, v] of Object.entries(input.events)) {
        if ((EMAIL_EVENTS as readonly string[]).includes(k)) set[`events.${k}`] = v;
      }
    }
    await EmailSetting.updateOne({ key: "default" }, { $set: set, $setOnInsert: { key: "default" } }, { upsert: true });
    return this.get();
  },

  async logs(page: number, status?: string) {
    const filter: Record<string, unknown> = {};
    if (status && ["SENT", "FAILED", "SKIPPED"].includes(status)) filter.status = status;
    const pageSize = 25;
    const [items, total, stats] = await Promise.all([
      EmailLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
      EmailLog.countDocuments(filter),
      EmailLog.aggregate<{ _id: string; n: number }>([
        { $match: { createdAt: { $gte: new Date(Date.now() - 30 * 86400000) } } },
        { $group: { _id: "$status", n: { $sum: 1 } } },
      ]),
    ]);
    return {
      items: items.map((l) => ({ id: String(l._id), to: l.to, subject: l.subject, type: l.type, status: l.status, error: l.error ?? null, createdAt: l.createdAt })),
      total,
      page,
      pageSize,
      stats: { sent: stats.find((s) => s._id === "SENT")?.n ?? 0, failed: stats.find((s) => s._id === "FAILED")?.n ?? 0, skipped: stats.find((s) => s._id === "SKIPPED")?.n ?? 0 },
    };
  },
};
