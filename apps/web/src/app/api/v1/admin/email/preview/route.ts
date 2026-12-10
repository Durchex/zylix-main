import { requireRole } from "@/server/http/auth";
import { withRoute } from "@/server/http/route";
import { baseUrl, button, infoBox, layout, paragraphs } from "@/server/services/email/templates";

/** A sample of the branded email design, for the admin's preview pane. */
export const GET = withRoute(async (req) => {
  requireRole(req, "ADMIN");
  const html = layout(
    `<h2 style="margin:0 0 12px;color:#111827">Your order is on its way 🚚</h2>${paragraphs("Hi Ada, good news — your order has shipped.")}${infoBox([["Order number", "ZLX-1A2B3C4D"], ["Carrier", "GIG Logistics"], ["Tracking number", "GIG123456789"]])}${button("Track your order", `${baseUrl()}/support/order-tracking`)}`,
    { preheader: "Your order has shipped." },
  );
  return { html };
});
