import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { withRoute, readJson } from "@/server/http/route";
import { requireRole } from "@/server/http/auth";
import { flashSaleInputSchema, flashSaleService } from "@/server/services/flashSale.service";

function refresh() {
  revalidateTag("flash", "max");
  revalidateTag("products", "max");
  revalidatePath("/");
  revalidatePath("/flash-sales");
}

export const GET = withRoute(async (req, { params }) => {
  requireRole(req, "ADMIN");
  return flashSaleService.adminGet(params.id);
});

export const PUT = withRoute(async (req, { params }) => {
  requireRole(req, "ADMIN");
  const result = await flashSaleService.update(params.id, flashSaleInputSchema.parse(await readJson(req)));
  refresh();
  return result;
});

export const DELETE = withRoute(async (req, { params }) => {
  requireRole(req, "ADMIN");
  await flashSaleService.remove(params.id);
  refresh();
  return new NextResponse(null, { status: 204 });
});
