import { withRoute } from "@/server/http/route";
import { flashSaleService } from "@/server/services/flashSale.service";

export const GET = withRoute(async () => flashSaleService.getLive(), {
  cache: { sMaxAge: 30, staleWhileRevalidate: 120 },
});
