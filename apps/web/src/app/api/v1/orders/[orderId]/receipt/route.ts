import { withRoute } from "@/server/http/route";
import { enforceRateLimit, receiptUploadRateLimit } from "@/server/http/rateLimit";
import { readImageUpload, uploadImage } from "@/server/lib/cloudinary";
import { orderService } from "@/server/services/order.service";

/** Customer uploads a screenshot/photo of their bank-transfer receipt. */
export const POST = withRoute(
  async (req, { params }) => {
    await enforceRateLimit(req, receiptUploadRateLimit);
    const buffer = await readImageUpload(req);
    const { url } = await uploadImage(buffer, "zylix/receipts");
    return orderService.attachReceipt(params.orderId, url);
  },
  { status: 201 },
);
