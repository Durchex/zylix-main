import { revalidatePath, revalidateTag } from "next/cache";
import { withRoute, readJson } from "@/server/http/route";
import { requireRole } from "@/server/http/auth";
import { adminOfferService } from "@/server/services/admin/offer.service";
import { offerInputSchema } from "@/server/validation/admin/offer.schema";

export const GET = withRoute(async (req) => {
  requireRole(req, "ADMIN");
  return adminOfferService.list();
});

export const POST = withRoute(
  async (req) => {
    requireRole(req, "ADMIN");
    const result = await adminOfferService.create(offerInputSchema.parse(await readJson(req)));
    revalidateTag("offers", "max");
    revalidatePath("/");
    return result;
  },
  { status: 201 },
);
