import { revalidatePath, revalidateTag } from "next/cache";
import { withRoute, readJson } from "@/server/http/route";
import { requireRole } from "@/server/http/auth";
import { flashSaleInputSchema, flashSaleService } from "@/server/services/flashSale.service";

export const GET = withRoute(async (req) => {
  requireRole(req, "ADMIN");
  return flashSaleService.adminList();
});

export const POST = withRoute(
  async (req) => {
    requireRole(req, "ADMIN");
    const result = await flashSaleService.create(flashSaleInputSchema.parse(await readJson(req)));
    revalidateTag("flash", "max");
    revalidateTag("products", "max");
    revalidatePath("/");
    revalidatePath("/flash-sales");
    return result;
  },
  { status: 201 },
);
