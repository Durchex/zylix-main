import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { withRoute } from "@/server/http/route";
import { syncFlashSales } from "@/server/services/flashSale.service";

/**
 * Called by Vercel Cron (see vercel.json) so sales start and end on time even
 * when nobody is browsing. Vercel sends `Authorization: Bearer $CRON_SECRET`
 * when CRON_SECRET is set; without it only the unauthenticated, harmless
 * "sync prices to the schedule" runs — it can't be made to do anything else.
 */
export const GET = withRoute(async (req: NextRequest) => {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: { message: "Unauthorized" } }, { status: 401 });
  }
  await syncFlashSales();
  revalidateTag("flash", "max");
  revalidatePath("/");
  revalidatePath("/flash-sales");
  return { ok: true };
});
