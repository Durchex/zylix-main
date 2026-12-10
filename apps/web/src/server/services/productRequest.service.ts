import "server-only";
import { notifyProductRequestFound } from "@/server/services/email/notify";
import { Types, type FilterQuery } from "mongoose";
import { ApiError } from "@/server/http/errors";
import { paginate } from "@/server/lib/pagination";
import { Product, ProductImage, ProductRequest, type ProductRequestDoc } from "@/server/models";
import type { z } from "zod";
import type {
  createProductRequestSchema,
  listProductRequestQuerySchema,
  updateProductRequestSchema,
} from "@/server/validation/productRequest.schema";

async function toDto(doc: ProductRequestDoc) {
  let linkedProduct: { id: string; name: string; slug: string; imageUrl: string | null } | null = null;
  if (doc.linkedProductId) {
    const [p, img] = await Promise.all([
      Product.findById(doc.linkedProductId).select("name slug").lean(),
      ProductImage.findOne({ productId: doc.linkedProductId }).sort({ sortOrder: 1 }).lean(),
    ]);
    if (p) linkedProduct = { id: String(p._id), name: p.name, slug: p.slug, imageUrl: img?.url ?? null };
  }
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    phone: doc.phone,
    productName: doc.productName,
    details: doc.details ?? null,
    status: doc.status,
    adminNote: doc.adminNote ?? null,
    notifiedAt: doc.notifiedAt ?? null,
    createdAt: doc.createdAt,
    linkedProduct,
  };
}

export const productRequestService = {
  async create(input: z.infer<typeof createProductRequestSchema>) {
    const { name, email, phone, productName, details } = input;
    // The same person re-submitting the same thing shouldn't create duplicates.
    const dupe = await ProductRequest.findOne({
      email,
      productName: new RegExp(`^${productName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
      status: { $in: ["NEW", "SEARCHING"] },
    }).lean();
    if (!dupe) await ProductRequest.create({ name, email, phone, productName, details: details || null });
  },

  async list(query: z.infer<typeof listProductRequestQuerySchema>) {
    const filter: FilterQuery<ProductRequestDoc> = {};
    if (query.status) filter.status = query.status;
    const [items, total, counts] = await Promise.all([
      ProductRequest.find(filter)
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.pageSize)
        .limit(query.pageSize)
        .lean<ProductRequestDoc[]>(),
      ProductRequest.countDocuments(filter),
      ProductRequest.aggregate<{ _id: string; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
    ]);
    return {
      ...paginate(await Promise.all(items.map(toDto)), total, query),
      counts: Object.fromEntries(counts.map((c) => [c._id, c.n])),
    };
  },

  async update(id: string, input: z.infer<typeof updateProductRequestSchema>) {
    if (!Types.ObjectId.isValid(id)) throw new ApiError(404, "Request not found");
    const set: Record<string, unknown> = {};
    const prevStatus = (await ProductRequest.findById(id).select("status").lean<{ status: string }>())?.status;
    if (input.status) set.status = input.status;
    if (input.adminNote !== undefined) set.adminNote = input.adminNote;
    if (input.linkedProductId !== undefined) {
      if (input.linkedProductId && !(await Product.exists({ _id: input.linkedProductId }))) {
        throw new ApiError(400, "Product not found");
      }
      set.linkedProductId = input.linkedProductId;
      if (input.linkedProductId && !input.status) set.status = "FOUND";
    }
    if (input.notified !== undefined) set.notifiedAt = input.notified ? new Date() : null;
    const doc = await ProductRequest.findByIdAndUpdate(id, set, { new: true }).lean<ProductRequestDoc>();
    if (!doc) throw new ApiError(404, "Request not found");
    if (doc.status === "FOUND" && prevStatus !== "FOUND" && doc.email) {
      const linked = doc.linkedProductId ? await Product.findById(doc.linkedProductId).select("slug name").lean<{ slug: string; name: string }>() : null;
      notifyProductRequestFound(doc.email, doc.name ?? "there", linked?.name ?? doc.productName ?? "your product", linked?.slug ?? null);
    }
    return { request: await toDto(doc) };
  },

  async remove(id: string) {
    if (!Types.ObjectId.isValid(id)) throw new ApiError(404, "Request not found");
    await ProductRequest.findByIdAndDelete(id);
  },
};
