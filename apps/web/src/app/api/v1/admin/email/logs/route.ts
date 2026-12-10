import { withRoute } from "@/server/http/route";
import { requireRole } from "@/server/http/auth";
import { emailSettingsService } from "@/server/services/email/settings.service";

export const GET = withRoute(async (req) => {
  requireRole(req, "ADMIN");
  const url = new URL(req.url);
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  return emailSettingsService.logs(page, url.searchParams.get("status") ?? undefined);
});
