import "server-only";
import { Types } from "mongoose";
import { z } from "zod";
import { ApiError } from "@/server/http/errors";
import {
  CAMPAIGN_AUDIENCES,
  EmailCampaign,
  EmailLog,
  NewsletterSubscriber,
  Order,
  User,
  type CampaignAudience,
  type EmailCampaignDoc,
} from "@/server/models";
import { getEmailConfig } from "./config";
import { formatFrom } from "./send";
import { resendSend, resendSendBatch, type OutgoingEmail } from "./resend";
import { baseUrl, button, escapeHtml, layout, paragraphs } from "./templates";
import { htmlToText } from "./templates";

const MAX_RECIPIENTS = 10000;
const BATCH = 50;

export const campaignInputSchema = z.object({
  subject: z.string().trim().min(1, "Add a subject").max(200),
  preheader: z.string().trim().max(200).nullish(),
  body: z.string().trim().min(1, "Write the message").max(20000),
  imageUrl: z.string().trim().url().max(500).nullish().or(z.literal("")),
  ctaLabel: z.string().trim().max(60).nullish(),
  ctaUrl: z.string().trim().url().max(500).nullish().or(z.literal("")),
  audience: z.enum(CAMPAIGN_AUDIENCES).default("ALL_CUSTOMERS"),
});
export type CampaignInput = z.infer<typeof campaignInputSchema>;

const clean = (v?: string | null) => (v && v.trim() ? v.trim() : null);

async function unsubscribedSet(): Promise<Set<string>> {
  const rows = await NewsletterSubscriber.find({ isSubscribed: false }).select("email").lean<Array<{ email: string }>>();
  return new Set(rows.map((r) => r.email.toLowerCase()));
}

/** The emails an audience resolves to, deduplicated, with unsubscribed people removed. */
export async function resolveAudience(audience: CampaignAudience): Promise<string[]> {
  const set = new Set<string>();
  const addUsers = async (filter: Record<string, unknown>) => {
    const users = await User.find({ role: "CUSTOMER", status: { $in: ["ACTIVE", "PENDING_VERIFICATION"] }, ...filter }).select("email").lean<Array<{ email: string }>>();
    users.forEach((u) => u.email && set.add(u.email.toLowerCase()));
  };
  const addSubscribers = async () => {
    const subs = await NewsletterSubscriber.find({ isSubscribed: true }).select("email").lean<Array<{ email: string }>>();
    subs.forEach((s) => s.email && set.add(s.email.toLowerCase()));
  };

  if (audience === "ALL_CUSTOMERS" || audience === "EVERYONE") await addUsers({});
  if (audience === "NEWSLETTER" || audience === "EVERYONE") await addSubscribers();
  if (audience === "BUYERS") {
    const ids = await Order.distinct("userId", { status: { $nin: ["CANCELLED", "PENDING"] }, userId: { $ne: null } });
    await addUsers({ _id: { $in: ids } });
  }
  const out = await unsubscribedSet();
  return [...set].filter((e) => !out.has(e) && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
}

function renderCampaign(c: Pick<EmailCampaignDoc, "subject" | "preheader" | "body" | "imageUrl" | "ctaLabel" | "ctaUrl">, firstName: string, email: string): string {
  const name = firstName || "there";
  const body = c.body.replace(/\{\{\s*firstName\s*\}\}/gi, name);
  const img = c.imageUrl ? `<p style="margin:0 0 16px"><img src="${escapeHtml(c.imageUrl)}" alt="" width="544" style="width:100%;max-width:544px;border-radius:12px;display:block"></p>` : "";
  const cta = c.ctaLabel && c.ctaUrl ? button(c.ctaLabel, c.ctaUrl) : "";
  return layout(`${img}${paragraphs(body)}${cta}`, {
    preheader: c.preheader ?? undefined,
    unsubscribeUrl: `${baseUrl()}/newsletter/unsubscribe?email=${encodeURIComponent(email)}`,
  });
}

const toDto = (c: EmailCampaignDoc) => ({
  id: String(c._id),
  subject: c.subject,
  preheader: c.preheader ?? "",
  body: c.body,
  imageUrl: c.imageUrl ?? "",
  ctaLabel: c.ctaLabel ?? "",
  ctaUrl: c.ctaUrl ?? "",
  audience: c.audience,
  status: c.status,
  total: c.recipients?.length ?? 0,
  cursor: c.cursor,
  sentCount: c.sentCount,
  failedCount: c.failedCount,
  startedAt: c.startedAt ?? null,
  finishedAt: c.finishedAt ?? null,
  createdAt: c.createdAt,
  updatedAt: c.updatedAt,
});

async function load(id: string): Promise<EmailCampaignDoc> {
  if (!Types.ObjectId.isValid(id)) throw new ApiError(404, "Campaign not found");
  const c = await EmailCampaign.findById(id).lean<EmailCampaignDoc>();
  if (!c) throw new ApiError(404, "Campaign not found");
  return c;
}

export const campaignService = {
  async list() {
    const items = await EmailCampaign.aggregate<EmailCampaignDoc & { total: number }>([
      { $addFields: { total: { $size: { $ifNull: ["$recipients", []] } } } },
      { $project: { recipients: 0 } },
      { $sort: { createdAt: -1 } },
      { $limit: 100 },
    ]);
    return { items: items.map((c) => ({ ...toDto(c), total: c.total })) };
  },

  async get(id: string) {
    const c = await load(id);
    return { campaign: toDto(c) };
  },

  async create(input: CampaignInput) {
    const c = await EmailCampaign.create({
      subject: input.subject, preheader: clean(input.preheader), body: input.body,
      imageUrl: clean(input.imageUrl), ctaLabel: clean(input.ctaLabel), ctaUrl: clean(input.ctaUrl), audience: input.audience,
    });
    return { campaign: toDto(await load(String(c._id))) };
  },

  async update(id: string, input: CampaignInput) {
    const c = await load(id);
    if (c.status !== "DRAFT") throw new ApiError(400, "This campaign has already been sent");
    await EmailCampaign.updateOne({ _id: id }, {
      subject: input.subject, preheader: clean(input.preheader), body: input.body,
      imageUrl: clean(input.imageUrl), ctaLabel: clean(input.ctaLabel), ctaUrl: clean(input.ctaUrl), audience: input.audience,
    });
    return { campaign: toDto(await load(id)) };
  },

  async remove(id: string) {
    const c = await load(id);
    if (c.status === "SENDING") throw new ApiError(400, "This campaign is sending right now");
    await EmailCampaign.deleteOne({ _id: id });
  },

  async audienceCount(audience: CampaignAudience) {
    return { count: (await resolveAudience(audience)).length };
  },

  /** Sends a single preview copy to one address. */
  async sendTest(id: string, to: string) {
    const c = await load(id);
    const cfg = await getEmailConfig();
    if (!cfg.apiKey) throw new ApiError(400, "Add your Resend API key first");
    const res = await resendSend(cfg.apiKey, {
      from: formatFrom(cfg.fromName, cfg.fromEmail), to, subject: `[Test] ${c.subject}`,
      html: renderCampaign(c, "there", to), ...(cfg.replyTo ? { reply_to: cfg.replyTo } : {}),
    });
    if (!res.ok) throw new ApiError(400, res.error ?? "Could not send the test email");
    return { sent: true };
  },

  /** Freezes the audience (first call) and sends the next batch. Call repeatedly until `done`. */
  async sendNext(id: string) {
    let c = await load(id);
    if (c.status === "SENT") return { campaign: toDto(c), done: true };
    const cfg = await getEmailConfig();
    if (!cfg.enabled) throw new ApiError(400, "Email sending is switched off in Email settings");
    if (!cfg.apiKey) throw new ApiError(400, "Add your Resend API key in Email settings first");

    if (c.status === "DRAFT") {
      const recipients = (await resolveAudience(c.audience)).slice(0, MAX_RECIPIENTS);
      if (recipients.length === 0) throw new ApiError(400, "There is nobody in this audience yet");
      await EmailCampaign.updateOne({ _id: id, status: "DRAFT" }, { status: "SENDING", recipients, cursor: 0, sentCount: 0, failedCount: 0, startedAt: new Date() });
      c = await load(id);
    }

    const slice = c.recipients.slice(c.cursor, c.cursor + BATCH);
    if (slice.length) {
      const users = await User.find({ email: { $in: slice } }).select("email firstName").lean<Array<{ email: string; firstName?: string }>>();
      const names = new Map(users.map((u) => [u.email.toLowerCase(), u.firstName ?? ""]));
      const from = formatFrom(cfg.fromName, cfg.fromEmail);
      const emails: OutgoingEmail[] = slice.map((to) => {
        const html = renderCampaign(c, names.get(to) ?? "", to);
        return {
          from, to, subject: c.subject, html, text: htmlToText(html),
          ...(cfg.replyTo ? { reply_to: cfg.replyTo } : {}),
          headers: { "List-Unsubscribe": `<${baseUrl()}/newsletter/unsubscribe?email=${encodeURIComponent(to)}>` },
        };
      });
      const results = await resendSendBatch(cfg.apiKey, emails);
      let ok = 0;
      let bad = 0;
      const logs = results.map((r, i) => {
        r.ok ? ok++ : bad++;
        return { to: slice[i], subject: c.subject, type: "campaign", status: r.ok ? "SENT" : "FAILED", providerId: r.id ?? null, error: r.ok ? null : (r.error ?? "Failed"), campaignId: c._id };
      });
      await EmailLog.insertMany(logs).catch(() => undefined);
      await EmailCampaign.updateOne({ _id: id }, { $inc: { cursor: slice.length, sentCount: ok, failedCount: bad } });
    }

    const fresh = await load(id);
    const done = fresh.cursor >= fresh.recipients.length;
    if (done) await EmailCampaign.updateOne({ _id: id }, { status: "SENT", finishedAt: new Date() });
    return { campaign: toDto(await load(id)), done };
  },
};
