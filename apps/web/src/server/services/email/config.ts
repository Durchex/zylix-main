import "server-only";
import { getEnv } from "@/server/config/env";
import { decryptSecret } from "@/server/lib/crypto";
import { EmailSetting, EMAIL_EVENTS, type EmailEvent, type EmailSettingDoc } from "@/server/models";

export const DEFAULT_FROM_EMAIL = "onboarding@resend.dev";

export interface EmailConfig {
  apiKey: string | null;
  /** Where the key came from — the admin panel wins over the environment variable. */
  keySource: "admin" | "env" | "none";
  fromName: string;
  fromEmail: string;
  replyTo: string | null;
  adminNotifyEmail: string | null;
  enabled: boolean;
  events: Record<EmailEvent, boolean>;
}

export async function getEmailSettingsDoc(): Promise<EmailSettingDoc | null> {
  return EmailSetting.findOne({ key: "default" }).lean<EmailSettingDoc>();
}

/** Effective email configuration: admin-panel values first, environment variables as the fallback. */
export async function getEmailConfig(): Promise<EmailConfig> {
  const [doc, env] = [await getEmailSettingsDoc(), getEnv()];

  let apiKey: string | null = null;
  let keySource: EmailConfig["keySource"] = "none";
  if (doc?.apiKeyEnc) {
    apiKey = decryptSecret(doc.apiKeyEnc);
    if (apiKey) keySource = "admin";
  }
  if (!apiKey && env.RESEND_API_KEY) {
    apiKey = env.RESEND_API_KEY;
    keySource = "env";
  }

  // EMAIL_FROM may be "Name <address>" or just an address.
  const envFrom = env.EMAIL_FROM?.match(/^\s*(?:"?([^"<]*?)"?\s*)?<([^>]+)>\s*$/);
  const fromEmail = doc?.fromEmail || (envFrom ? envFrom[2] : env.EMAIL_FROM) || DEFAULT_FROM_EMAIL;
  const fromName = doc?.fromName || (envFrom?.[1] ?? "") || "ZylixStore";

  const events = {} as Record<EmailEvent, boolean>;
  for (const e of EMAIL_EVENTS) events[e] = doc?.events?.[e] !== false;

  return {
    apiKey,
    keySource,
    fromName,
    fromEmail,
    replyTo: doc?.replyTo || null,
    adminNotifyEmail: doc?.adminNotifyEmail || null,
    enabled: doc?.enabled !== false,
    events,
  };
}
