import { withRoute, readQuery } from "@/server/http/route";
import { requireRole } from "@/server/http/auth";
import { productRequestService } from "@/server/services/productRequest.service";
import { listProductRequestQuerySchema } from "@/server/validation/productRequest.schema";

export const GET = withRoute(async (req) => {
  requireRole(req, "ADMIN");
  return productRequestService.list(listProductRequestQuerySchema.parse(readQuery(req)));
});
