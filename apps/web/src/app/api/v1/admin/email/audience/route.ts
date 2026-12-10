import { withRoute } from "@/server/http/route";
import { requireRole } from "@/server/http/auth";
import { CAMPAIGN_AUDIENCES, type CampaignAudience } from "@/server/models";
import { campaignService } from "@/server/services/email/campaign.service";

export const GET = withRoute(async (req) => {
  requireRole(req, "ADMIN");
  const a = new URL(req.url).searchParams.get("audience") as CampaignAudience;
  const audience = CAMPAIGN_AUDIENCES.includes(a) ? a : "ALL_CUSTOMERS";
  return campaignService.audienceCount(audience);
});
