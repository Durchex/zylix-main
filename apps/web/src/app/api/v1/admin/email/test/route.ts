import { z } from "zod";
import { withRoute, readJson } from "@/server/http/route";
import { requireRole } from "@/server/http/auth";
import { ApiError } from "@/server/http/errors";
import { getEmailConfig } from "@/server/services/email/config";
import { deliver } from "@/server/services/email/send";
import { button, layout, paragraphs } from "@/server/services/email/templates";

const schema = z.object({ to: z.string().trim().email("Enter a valid email") });

export const POST = withRoute(async (req) => {
  requireRole(req, "ADMIN");
  const { to } = schema.parse(await readJson(req));
  const cfg = await getEmailConfig();
  if (!cfg.apiKey) throw new ApiError(400, "Add your Resend API key first");
  const res = await deliver({
    to, type: "test", subject: "Test email from ZylixStore",
    html: layout(`<h2 style="margin:0 0 12px">It works! ✅</h2>${paragraphs("This is a test email from your ZylixStore admin panel. Resend is connected and ready to send order updates and marketing emails.")}${button("Open the store", "https://www.zylixstore.online")}`),
  });
  if (!res.ok) throw new ApiError(400, res.error ?? "Could not send the test email");
  return { sent: true };
});
