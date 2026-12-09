import { withRoute, readJson } from "@/server/http/route";
import { enforceRateLimit, publicFormRateLimit } from "@/server/http/rateLimit";
import { productRequestService } from "@/server/services/productRequest.service";
import { createProductRequestSchema } from "@/server/validation/productRequest.schema";

export const POST = withRoute(
  async (req) => {
    await enforceRateLimit(req, publicFormRateLimit);
    const input = createProductRequestSchema.parse(await readJson(req));
    await productRequestService.create(input);
    return {
      message: "We've received your request and we're on it. We'll get back to you as soon as we find the product.",
    };
  },
  { status: 201 },
);
