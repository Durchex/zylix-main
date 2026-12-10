import "server-only";
import { Types } from "mongoose";
import { z } from "zod";
import { ApiError } from "@/server/http/errors";
import {
  FlashSale,
  Product,
  ProductImage,
  ProductVariant,
  type FlashSaleDoc,
  type FlashSaleItemDoc,
} from "@/server/models";
import { productService } from "@/server/services/product.service";
import { productListQuerySchema } from "@/server/validation/product.schema";

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid id");

export const flashSaleInputSchema = z
  .object({
    name: z.string().trim().min(1).max(80).default("Flash Sale"),
    isActive: z.boolean().default(true),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime(),
    items: z
      .array(z.object({ productId: objectId, salePrice: z.number().positive().max(1e10) }))
      .min(1, "Add at least one product")
      .max(200),
  })
  .refine((v) => new Date(v.endsAt) > new Date(v.startsAt), { message: "The end time must be after the start time" })
  .refine((v) => new Set(v.items.map((i) => i.productId)).size === v.items.length, {
    message: "A product can only appear once in a sale",
  });
export type FlashSaleInput = z.infer<typeof flashSaleInputSchema>;

const isLive = (sale: Pick<FlashSaleDoc, "isActive" | "startsAt" | "endsAt">, now = new Date()) =>
  sale.isActive && sale.startsAt <= now && now < sale.endsAt;

/** Switches one product to its sale price, remembering what to put back. */
async function applyItem(saleId: Types.ObjectId, item: FlashSaleItemDoc): Promise<void> {
  // Already on sale in another live sale? Leave it alone rather than stack prices.
  const clash = await FlashSale.exists({
    _id: { $ne: saleId },
    items: { $elemMatch: { productId: item.productId, applied: true } },
  });
  if (clash) return;

  const product = await Product.findById(item.productId).lean();
  if (!product || item.salePrice >= product.basePrice) return;
  const variants = await ProductVariant.find({ productId: item.productId }).lean();
  const ratio = item.salePrice / product.basePrice;

  // Claim the item first (only one request can flip applied false -> true), then change prices.
  const claimed = await FlashSale.updateOne(
    { _id: saleId, items: { $elemMatch: { productId: item.productId, applied: false } } },
    {
      $set: {
        "items.$.applied": true,
        "items.$.original": {
          basePrice: product.basePrice,
          compareAtPrice: product.compareAtPrice ?? null,
          variants: variants.map((v) => ({ variantId: v._id, price: v.price, compareAtPrice: v.compareAtPrice ?? null })),
        },
      },
    },
  );
  if (claimed.modifiedCount === 0) return;

  await Product.updateOne(
    { _id: item.productId },
    { $set: { basePrice: item.salePrice, compareAtPrice: Math.max(product.compareAtPrice ?? 0, product.basePrice) } },
  );
  for (const v of variants) {
    await ProductVariant.updateOne(
      { _id: v._id },
      { $set: { price: Math.round(v.price * ratio), compareAtPrice: Math.max(v.compareAtPrice ?? 0, v.price) } },
    );
  }
}

/** Puts a product's prices back to what they were before the sale. */
async function restoreItem(saleId: Types.ObjectId, item: FlashSaleItemDoc): Promise<void> {
  const claimed = await FlashSale.updateOne(
    { _id: saleId, items: { $elemMatch: { productId: item.productId, applied: true } } },
    { $set: { "items.$.applied": false } },
  );
  if (claimed.modifiedCount === 0 || !item.original) return;
  await Product.updateOne(
    { _id: item.productId },
    { $set: { basePrice: item.original.basePrice, compareAtPrice: item.original.compareAtPrice } },
  );
  for (const v of item.original.variants) {
    await ProductVariant.updateOne({ _id: v.variantId }, { $set: { price: v.price, compareAtPrice: v.compareAtPrice } });
  }
}

/**
 * Brings every product's price in line with the sale schedule: sales that are
 * live get their sale prices applied, sales that have ended (or been switched
 * off) get the original prices put back. Safe to call any time, as often as you
 * like — it only changes what is out of step. Runs after every admin edit, when
 * the public flash-sale endpoint is read, and from the scheduled cron job.
 */
export async function syncFlashSales(): Promise<void> {
  const sales = await FlashSale.find({
    $or: [{ items: { $elemMatch: { applied: true } } }, { isActive: true, endsAt: { $gt: new Date() } }],
  }).lean<FlashSaleDoc[]>();
  const now = new Date();
  for (const sale of sales) {
    const live = isLive(sale, now);
    for (const item of sale.items) {
      if (live && !item.applied) await applyItem(sale._id, item);
      if (!live && item.applied) await restoreItem(sale._id, item);
    }
  }
}

async function describe(sale: FlashSaleDoc) {
  const ids = sale.items.map((i) => i.productId);
  const [products, images] = await Promise.all([
    Product.find({ _id: { $in: ids } }).select("_id name slug basePrice").lean(),
    ProductImage.find({ productId: { $in: ids } }).sort({ sortOrder: 1 }).lean(),
  ]);
  const imageById = new Map<string, string>();
  for (const i of images) if (!imageById.has(String(i.productId))) imageById.set(String(i.productId), i.url);
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const now = new Date();
  return {
    id: String(sale._id),
    name: sale.name,
    isActive: sale.isActive,
    startsAt: sale.startsAt,
    endsAt: sale.endsAt,
    state: !sale.isActive ? "OFF" : now < sale.startsAt ? "SCHEDULED" : now >= sale.endsAt ? "ENDED" : "LIVE",
    items: sale.items.map((i) => {
      const p = byId.get(String(i.productId));
      const originalPrice = i.applied && i.original ? i.original.basePrice : (p?.basePrice ?? 0);
      return {
        productId: String(i.productId),
        name: p?.name ?? "(deleted product)",
        slug: p?.slug ?? null,
        imageUrl: imageById.get(String(i.productId)) ?? null,
        salePrice: i.salePrice,
        originalPrice,
        applied: i.applied,
      };
    }),
  };
}

export const flashSaleService = {
  /** The live sale for the storefront (most recently started if several), with product cards. */
  async getLive() {
    await syncFlashSales();
    const now = new Date();
    const sale = await FlashSale.findOne({ isActive: true, startsAt: { $lte: now }, endsAt: { $gt: now } })
      .sort({ startsAt: -1 })
      .lean<FlashSaleDoc>();
    if (!sale) return { sale: null, products: [] };

    const ids = sale.items.filter((i) => i.applied).map((i) => String(i.productId));
    if (ids.length === 0) return { sale: null, products: [] };
    const page = await productService.list(
      productListQuerySchema.parse({ ids: ids.join(","), pageSize: String(Math.min(48, ids.length)) }),
    );
    const order = new Map(ids.map((id, i) => [id, i]));
    const products = [...page.items].sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    return { sale: { id: String(sale._id), name: sale.name, endsAt: sale.endsAt }, products };
  },

  async adminList() {
    await syncFlashSales();
    const sales = await FlashSale.find().sort({ startsAt: -1 }).limit(50).lean<FlashSaleDoc[]>();
    return { items: await Promise.all(sales.map(describe)) };
  },

  async adminGet(id: string) {
    if (!Types.ObjectId.isValid(id)) throw new ApiError(404, "Flash sale not found");
    const sale = await FlashSale.findById(id).lean<FlashSaleDoc>();
    if (!sale) throw new ApiError(404, "Flash sale not found");
    return { sale: await describe(sale) };
  },

  async create(input: FlashSaleInput) {
    await assertSaleable(input);
    const doc = await FlashSale.create({
      name: input.name,
      isActive: input.isActive,
      startsAt: new Date(input.startsAt),
      endsAt: new Date(input.endsAt),
      items: input.items.map((i) => ({ productId: i.productId, salePrice: i.salePrice, applied: false })),
    });
    await syncFlashSales();
    return this.adminGet(String(doc._id));
  },

  async update(id: string, input: FlashSaleInput) {
    if (!Types.ObjectId.isValid(id)) throw new ApiError(404, "Flash sale not found");
    const existing = await FlashSale.findById(id).lean<FlashSaleDoc>();
    if (!existing) throw new ApiError(404, "Flash sale not found");
    // Put every price back first, so the new sale prices are checked against real prices.
    for (const item of existing.items) if (item.applied) await restoreItem(existing._id, item);
    try {
      await assertSaleable(input);
    } catch (err) {
      await syncFlashSales(); // re-apply the old sale unchanged
      throw err;
    }
    await FlashSale.updateOne(
      { _id: id },
      {
        name: input.name,
        isActive: input.isActive,
        startsAt: new Date(input.startsAt),
        endsAt: new Date(input.endsAt),
        items: input.items.map((i) => ({ productId: i.productId, salePrice: i.salePrice, applied: false })),
      },
    );
    await syncFlashSales();
    return this.adminGet(id);
  },

  async remove(id: string) {
    if (!Types.ObjectId.isValid(id)) throw new ApiError(404, "Flash sale not found");
    const existing = await FlashSale.findById(id).lean<FlashSaleDoc>();
    if (!existing) return;
    for (const item of existing.items) if (item.applied) await restoreItem(existing._id, item);
    await FlashSale.deleteOne({ _id: id });
  },
};

async function assertSaleable(input: FlashSaleInput) {
  const products = await Product.find({ _id: { $in: input.items.map((i) => i.productId) } })
    .select("_id name basePrice")
    .lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));
  for (const item of input.items) {
    const p = byId.get(item.productId);
    if (!p) throw new ApiError(400, "One of the products no longer exists");
    if (item.salePrice >= p.basePrice) {
      throw new ApiError(400, `The sale price for "${p.name}" must be lower than its normal price (₦${p.basePrice.toLocaleString("en-NG")})`);
    }
  }
}
