import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { withRoute, readJson } from "@/server/http/route";
import { requireRole } from "@/server/http/auth";
import { adminOfferService } from "@/server/services/admin/offer.service";
import { offerUpdateSchema } from "@/server/validation/admin/offer.schema";

function refresh() {
  revalidateTag("offers", "max");
  revalidatePath("/");
}

export const GET = withRoute(async (req, { params }) => {
  requireRole(req, "ADMIN");
  return adminOfferService.getById(params.id);
});

export const PATCH = withRoute(async (req, { params }) => {
  requireRole(req, "ADMIN");
  const result = await adminOfferService.update(params.id, offerUpdateSchema.parse(await readJson(req)));
  refresh();
  return result;
});

export const DELETE = withRoute(async (req, { params }) => {
  requireRole(req, "ADMIN");
  await adminOfferService.remove(params.id);
  refresh();
  return new NextResponse(null, { status: 204 });
});
