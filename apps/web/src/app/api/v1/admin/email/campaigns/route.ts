import { withRoute, readJson } from "@/server/http/route";
import { requireRole } from "@/server/http/auth";
import { campaignInputSchema, campaignService } from "@/server/services/email/campaign.service";

export const GET = withRoute(async (req) => {
  requireRole(req, "ADMIN");
  return campaignService.list();
});

export const POST = withRoute(
  async (req) => {
    requireRole(req, "ADMIN");
    return campaignService.create(campaignInputSchema.parse(await readJson(req)));
  },
  { status: 201 },
);
