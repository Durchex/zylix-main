import { withRoute } from "@/server/http/route";
import { offerService } from "@/server/services/offer.service";

export const GET = withRoute(async () => offerService.listPublic(), {
  cache: { sMaxAge: 120, staleWhileRevalidate: 600 },
});
