import { withRoute, readJson } from "@/server/http/route";
import { requireRole } from "@/server/http/auth";
import { emailSettingsService, updateEmailSettingsSchema } from "@/server/services/email/settings.service";

export const GET = withRoute(async (req) => {
  requireRole(req, "ADMIN");
  return emailSettingsService.get();
});

export const PUT = withRoute(async (req) => {
  requireRole(req, "ADMIN");
  return emailSettingsService.update(updateEmailSettingsSchema.parse(await readJson(req)));
});
