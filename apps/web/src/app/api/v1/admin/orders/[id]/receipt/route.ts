import { z } from "zod";
import { withRoute, readJson } from "@/server/http/route";
import { requireRole } from "@/server/http/auth";
import { adminOrderService } from "@/server/services/admin/order.service";

const rejectSchema = z.object({ reason: z.string().trim().min(1, "Say why it was rejected").max(300) });

/** Reject the uploaded receipt so the customer can upload a correct one. */
export const DELETE = withRoute(async (req, { params }) => {
  const admin = requireRole(req, "ADMIN");
  const { reason } = rejectSchema.parse(await readJson(req));
  const order = await adminOrderService.rejectReceipt(params.id, reason, admin.id);
  return { order };
});
