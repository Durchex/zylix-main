import "server-only";
import { baseUrl, button, escapeHtml, layout, paragraphs } from "@/server/services/email/templates";
import { deliver } from "@/server/services/email/send";

/**
 * Account emails (verification, password reset) go through the same Resend
 * sender and admin-panel settings as every other email.
 */
export const emailService = {
  async send(to: string, subject: string, body: string): Promise<void> {
    await deliver({ to, subject, type: "general", html: layout(paragraphs(escapeHtml(body))) });
  },

  async sendVerificationEmail(to: string, token: string): Promise<void> {
    const link = `${baseUrl()}/auth/verify-email/${token}`;
    await deliver({
      to, type: "verifyEmail", subject: "Verify your ZylixStore account",
      html: layout(`<h2 style="margin:0 0 12px;color:#111827">Confirm your email</h2>${paragraphs("Tap the button below to verify your email address and finish setting up your account.")}${button("Verify my email", link)}${paragraphs("If you didn't create an account, you can ignore this email.")}`),
    });
  },

  async sendPasswordResetEmail(to: string, token: string): Promise<void> {
    const link = `${baseUrl()}/auth/reset-password/${token}`;
    await deliver({
      to, type: "passwordReset", subject: "Reset your ZylixStore password",
      html: layout(`<h2 style="margin:0 0 12px;color:#111827">Reset your password</h2>${paragraphs("We got a request to reset your password. This link works for a short time.")}${button("Choose a new password", link)}${paragraphs("If you didn't ask for this, you can safely ignore this email.")}`),
    });
  },
};
