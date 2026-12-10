import { z } from "zod";

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid id");

const giftSchema = z
  .object({
    productId: objectId.optional().nullable(),
    name: z.string().trim().max(120).optional().nullable(),
    imageUrl: z.string().url().optional().nullable().or(z.literal("")),
    description: z.string().trim().max(300).optional().nullable(),
  })
  .refine((g) => g.productId || (g.name && g.name.length > 0), {
    message: "Pick an existing product or give the gift a name",
  });

export const offerInputSchema = z.object({
  productId: objectId,
  gifts: z.array(giftSchema).max(4).default([]),
  headline: z.string().trim().max(120).optional().nullable(),
  blurb: z.string().trim().max(400).optional().nullable(),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
  startsAt: z.string().datetime().optional().nullable().or(z.literal("")),
  endsAt: z.string().datetime().optional().nullable().or(z.literal("")),
});
export type OfferInput = z.infer<typeof offerInputSchema>;
export const offerUpdateSchema = offerInputSchema.partial();

export const bulkOfferSchema = z.object({
  // Either one shared gift list for every product, or each product with its own gifts.
  productIds: z.array(objectId).max(100).default([]),
  items: z.array(z.object({ productId: objectId, gifts: z.array(giftSchema).max(4).default([]) })).max(100).default([]),
  gifts: z.array(giftSchema).max(4).default([]),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
  startsAt: z.string().datetime().optional().nullable().or(z.literal("")),
  endsAt: z.string().datetime().optional().nullable().or(z.literal("")),
}).refine((b) => b.productIds.length + b.items.length > 0, { message: "Pick at least one product" });
export type BulkOfferInput = z.infer<typeof bulkOfferSchema>;
