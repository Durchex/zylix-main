import { withRoute, readQuery } from "@/server/http/route";
import { requireRole } from "@/server/http/auth";
import { analyticsService } from "@/server/services/analytics.service";

export const GET = withRoute(async (req) => {
  requireRole(req, "ADMIN");
  const raw = Number((readQuery(req) as Record<string, string>).days);
  const days = [1, 7, 30, 90].includes(raw) ? raw : 7;
  return analyticsService.report(days);
});
