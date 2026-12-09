import { z } from "zod";
import { PRODUCT_REQUEST_STATUSES } from "@/server/models/engagement";

export const createProductRequestSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(200),
  phone: z.string().trim().min(7).max(25).regex(/^[+\d][\d\s()-]+$/, "Enter a valid phone number"),
  productName: z.string().trim().min(2).max(200),
  details: z.string().trim().max(1000).optional(),
  // Honeypot: real people never see or fill this field.
  website: z.string().max(0).optional(),
});

const objectId = z.string().regex(/^[a-f0-9]{24}$/i);

export const updateProductRequestSchema = z.object({
  status: z.enum(PRODUCT_REQUEST_STATUSES).optional(),
  linkedProductId: objectId.nullable().optional(),
  adminNote: z.string().trim().max(500).nullable().optional(),
  notified: z.boolean().optional(),
});

export const listProductRequestQuerySchema = z.object({
  status: z.enum(PRODUCT_REQUEST_STATUSES).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(30),
});
