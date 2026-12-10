import { revalidatePath, revalidateTag } from "next/cache";
import { withRoute, readJson } from "@/server/http/route";
import { requireRole } from "@/server/http/auth";
import { adminOfferService } from "@/server/services/admin/offer.service";
import { bulkOfferSchema } from "@/server/validation/admin/offer.schema";

export const POST = withRoute(
  async (req) => {
    requireRole(req, "ADMIN");
    const result = await adminOfferService.createBulk(bulkOfferSchema.parse(await readJson(req)));
    revalidateTag("offers", "max");
    revalidatePath("/");
    return result;
  },
  { status: 201 },
);
