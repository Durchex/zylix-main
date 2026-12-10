import { withRoute, readJson } from "@/server/http/route";
import { requireRole } from "@/server/http/auth";
import { campaignInputSchema, campaignService } from "@/server/services/email/campaign.service";

export const GET = withRoute(async (req, { params }) => {
  requireRole(req, "ADMIN");
  return campaignService.get(params.id);
});

export const PUT = withRoute(async (req, { params }) => {
  requireRole(req, "ADMIN");
  return campaignService.update(params.id, campaignInputSchema.parse(await readJson(req)));
});

export const DELETE = withRoute(async (req, { params }) => {
  requireRole(req, "ADMIN");
  await campaignService.remove(params.id);
  return { ok: true };
});
