import "server-only";
import { ShippingZone } from "@/server/models";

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
    const places = [state, city].map((v) => v.trim().toLowerCase()).filter(Boolean);

    const matched =
      zones.find((zone) => zone.states.some((s) => places.includes(s.trim().toLowerCase()))) ??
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
