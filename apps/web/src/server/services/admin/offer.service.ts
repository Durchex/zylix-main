import "server-only";
import { Types } from "mongoose";
import { ApiError } from "@/server/http/errors";
import { SpecialOffer, Product, type SpecialOfferDoc } from "@/server/models";
import { resolveOffers } from "@/server/services/offer.service";
import type { OfferInput } from "@/server/validation/admin/offer.schema";

function clean(input: Partial<OfferInput>) {
  const out: Record<string, unknown> = { ...input };
  if ("startsAt" in input) out.startsAt = input.startsAt ? new Date(input.startsAt) : null;
  if ("endsAt" in input) out.endsAt = input.endsAt ? new Date(input.endsAt) : null;
  if (input.gifts) {
    out.gifts = input.gifts.map((g) => ({
      productId: g.productId || null,
      name: g.name || null,
      imageUrl: g.imageUrl || null,
      description: g.description || null,
    }));
  }
  return out;
}

async function one(id: string) {
  const doc = await SpecialOffer.findById(id).lean<SpecialOfferDoc>();
  if (!doc) throw new ApiError(404, "Offer not found");
  const [resolved] = await resolveOffers([doc], { publicOnly: false });
  return { ...(resolved ?? { id }), raw: { productId: String(doc.productId), gifts: doc.gifts } };
}

export const adminOfferService = {
  async list() {
    const docs = await SpecialOffer.find().sort({ sortOrder: 1, createdAt: -1 }).lean<SpecialOfferDoc[]>();
    return { items: await resolveOffers(docs, { publicOnly: false }) };
  },

  async getById(id: string) {
    if (!Types.ObjectId.isValid(id)) throw new ApiError(404, "Offer not found");
    return { offer: await one(id) };
  },

  async create(input: OfferInput) {
    if (!(await Product.exists({ _id: input.productId }))) throw new ApiError(400, "Product not found");
    const doc = await SpecialOffer.create(clean(input));
    return { offer: await one(String(doc._id)) };
  },

  async update(id: string, input: Partial<OfferInput>) {
    if (!Types.ObjectId.isValid(id)) throw new ApiError(404, "Offer not found");
    if (input.productId && !(await Product.exists({ _id: input.productId }))) {
      throw new ApiError(400, "Product not found");
    }
    const updated = await SpecialOffer.findByIdAndUpdate(id, clean(input), { new: true }).lean();
    if (!updated) throw new ApiError(404, "Offer not found");
    return { offer: await one(id) };
  },

  async remove(id: string) {
    if (!Types.ObjectId.isValid(id)) throw new ApiError(404, "Offer not found");
    await SpecialOffer.findByIdAndDelete(id);
  },
};
