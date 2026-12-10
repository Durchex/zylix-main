import { withRoute } from "@/server/http/route";
import { requireRole } from "@/server/http/auth";
import { campaignService } from "@/server/services/email/campaign.service";

/** Sends the next batch (the first call freezes the audience). The admin page calls this until `done`. */
export const POST = withRoute(async (req, { params }) => {
  requireRole(req, "ADMIN");
  return campaignService.sendNext(params.id);
});
