import { withRoute } from "@/server/http/route";
import { offerService } from "@/server/services/offer.service";

/** The live special offer (with its free gifts) for one product, or `{ offer: null }`. */
export const GET = withRoute(async (_req, { params }) => offerService.getForProduct(params.slug), {
  cache: { sMaxAge: 120, staleWhileRevalidate: 600 },
});
