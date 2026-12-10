import { z } from "zod";
import { withRoute, readJson } from "@/server/http/route";
import { requireRole } from "@/server/http/auth";
import { campaignService } from "@/server/services/email/campaign.service";

const schema = z.object({ to: z.string().trim().email("Enter a valid email") });

export const POST = withRoute(async (req, { params }) => {
  requireRole(req, "ADMIN");
  const { to } = schema.parse(await readJson(req));
  return campaignService.sendTest(params.id, to);
});
