import { NextResponse } from "next/server";
import { withRoute, readJson } from "@/server/http/route";
import { requireRole } from "@/server/http/auth";
import { productRequestService } from "@/server/services/productRequest.service";
import { updateProductRequestSchema } from "@/server/validation/productRequest.schema";

export const PATCH = withRoute(async (req, { params }) => {
  requireRole(req, "ADMIN");
  return productRequestService.update(params.id, updateProductRequestSchema.parse(await readJson(req)));
});

export const DELETE = withRoute(async (req, { params }) => {
  requireRole(req, "ADMIN");
  await productRequestService.remove(params.id);
  return new NextResponse(null, { status: 204 });
});
