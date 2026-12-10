import "server-only";
import { Types } from "mongoose";
import { Product, ProductImage, SpecialOffer, type SpecialOfferDoc } from "@/server/models";

interface ProductLite {
  id: string;
  slug: string;
  name: string;
  description: string;
  basePrice: number;
  compareAtPrice: number | null;
  currency: string;
  imageUrl: string | null;
}

/** Plain text, trimmed to a sentence or two — product descriptions can be long/HTML. */
function snippet(text: string, max = 160): string {
  const plain = text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return plain.length > max ? `${plain.slice(0, max - 1).trimEnd()}…` : plain;
}

export async function loadProductsLite(ids: string[]): Promise<Map<string, ProductLite>> {
  const unique = [...new Set(ids)].filter((id) => Types.ObjectId.isValid(id));
  if (unique.length === 0) return new Map();
  const [products, images] = await Promise.all([
    Product.find({ _id: { $in: unique } })
      .select("_id slug name description basePrice compareAtPrice currency status")
      .lean(),
    ProductImage.find({ productId: { $in: unique } }).sort({ sortOrder: 1 }).lean(),
  ]);
  const firstImage = new Map<string, string>();
  for (const img of images) {
    const key = String(img.productId);
    if (!firstImage.has(key)) firstImage.set(key, img.url);
  }
  return new Map(
    products.map((p) => [
      String(p._id),
      {
        id: String(p._id),
        slug: p.slug,
        name: p.name,
        description: p.description,
        basePrice: p.basePrice,
        compareAtPrice: p.compareAtPrice ?? null,
        currency: p.currency,
        imageUrl: firstImage.get(String(p._id)) ?? null,
        status: p.status,
      } as ProductLite & { status: string },
    ]),
  );
}

export async function resolveOffers(offers: SpecialOfferDoc[], { publicOnly }: { publicOnly: boolean }) {
  const ids = offers.flatMap((o) => [String(o.productId), ...o.gifts.map((g) => (g.productId ? String(g.productId) : ""))]);
  const products = await loadProductsLite(ids.filter(Boolean));

  const result = [];
  for (const offer of offers) {
    const product = products.get(String(offer.productId)) as (ProductLite & { status?: string }) | undefined;
    if (!product || (publicOnly && product.status !== "ACTIVE")) continue;

    const gifts = offer.gifts
      .map((gift) => {
        const linked = gift.productId ? products.get(String(gift.productId)) : null;
        const name = gift.name || linked?.name;
        if (!name) return null;
        return {
          name,
          imageUrl: gift.imageUrl || linked?.imageUrl || null,
          description: snippet(gift.description || linked?.description || "", 110) || null,
          productSlug: linked?.slug ?? null,
        };
      })
      .filter((g): g is NonNullable<typeof g> => g !== null);

    result.push({
      id: String(offer._id),
      headline: offer.headline || product.name,
      blurb: offer.blurb || snippet(product.description),
      isActive: offer.isActive,
      sortOrder: offer.sortOrder,
      startsAt: offer.startsAt ?? null,
      endsAt: offer.endsAt ?? null,
      product: {
        id: product.id,
        slug: product.slug,
        name: product.name,
        imageUrl: product.imageUrl,
        basePrice: String(product.basePrice),
        compareAtPrice: product.compareAtPrice != null ? String(product.compareAtPrice) : null,
        currency: product.currency,
      },
      gifts,
    });
  }
  return result;
}

export const offerService = {
  /** Active offers inside their date window, ready for the home-page slider. */
  async listPublic() {
    const now = new Date();
    const offers = await SpecialOffer.find({
      isActive: true,
      $and: [
        { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
        { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
      ],
    })
      .sort({ sortOrder: 1, createdAt: -1 })
      .limit(10)
      .lean<SpecialOfferDoc[]>();
    return { offers: await resolveOffers(offers, { publicOnly: true }) };
  },

  /** The live offer for one product (by slug), used to dress up its product page. */
  async getForProduct(slug: string) {
    const product = await Product.findOne({ slug, status: "ACTIVE" }).select("_id").lean();
    if (!product) return { offer: null };
    const now = new Date();
    const doc = await SpecialOffer.findOne({
      productId: product._id,
      isActive: true,
      $and: [
        { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
        { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
      ],
    }).lean<SpecialOfferDoc>();
    if (!doc) return { offer: null };
    const [offer] = await resolveOffers([doc], { publicOnly: true });
    return { offer: offer ?? null };
  },
};
