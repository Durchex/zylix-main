import "server-only";
import { ShippingZone } from "@/server/models";

/**
 * Customers (and Google address suggestions) write "Lagos State", "FCT" or
 * "Federal Capital Territory"; zones are typed by hand. Compare on a
 * normalised key so those all land on the right zone.
 */
function placeKey(value: string): string {
  const key = value
    .trim()
    .toLowerCase()
    .replace(/[-_.,]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+state$/, "")
    .replace(/^state of\s+/, "")
    .trim();
  if (key === "fct" || key === "federal capital territory" || key === "abuja fct" || key === "fct abuja") return "abuja";
  return key;
}

export interface ShippingQuote {
  fee: number;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
  zoneName: string;
  zoneId: string;
}

export const shippingService = {
  /**
   * Delivery is priced only by the admin's shipping zones. A zone matches when one of
   * its places equals the customer's state or city (case-insensitive); otherwise the zone
   * marked as default is used. Returns null when no zone covers the destination.
   */
  async getQuote(state: string, subtotal: number, city = ""): Promise<ShippingQuote | null> {
    const zones = await ShippingZone.find().lean();
    const places = [state, city].map(placeKey).filter(Boolean);

    const matched =
      zones.find((zone) => zone.states.some((s) => places.includes(placeKey(s)))) ??
      zones.find((zone) => zone.isDefault) ??
      null;
    if (!matched) return null;

    const threshold = matched.freeShippingThreshold ?? null;
    const fee = threshold !== null && subtotal >= threshold ? 0 : matched.fee;

    return {
      fee,
      estimatedDaysMin: matched.estimatedDaysMin,
      estimatedDaysMax: matched.estimatedDaysMax,
      zoneName: matched.name,
      zoneId: String(matched._id),
    };
  },
};
