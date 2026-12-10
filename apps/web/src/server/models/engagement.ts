import "server-only";
import { Schema, type Types } from "mongoose";
import { baseSchemaOptions, defineModel, ref } from "./base";

/**
 * A "special offer": one headline product shown in the home-page slider,
 * together with the free gifts that come with it. Gifts are either an existing
 * catalog product (productId) or a one-off item the admin typed in
 * (name/imageUrl/description) — e.g. a PlayStation that isn't sold on the site.
 */
export interface OfferGiftDoc {
  productId?: Types.ObjectId | null;
  name?: string | null;
  imageUrl?: string | null;
  description?: string | null;
}

export interface SpecialOfferDoc {
  _id: Types.ObjectId;
  productId: Types.ObjectId;
  gifts: OfferGiftDoc[];
  /** Optional custom copy; the product's own name/description are used when empty. */
  headline?: string | null;
  blurb?: string | null;
  isActive: boolean;
  sortOrder: number;
  startsAt?: Date | null;
  endsAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const offerSchema = new Schema<SpecialOfferDoc>(
  {
    productId: ref("Product", { required: true, index: true }),
    gifts: [
      {
        _id: false,
        productId: ref("Product", { default: null }),
        name: { type: String, default: null },
        imageUrl: { type: String, default: null },
        description: { type: String, default: null },
      },
    ],
    headline: { type: String, default: null },
    blurb: { type: String, default: null },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
  },
  { ...baseSchemaOptions, timestamps: true },
);

export const SpecialOffer = defineModel<SpecialOfferDoc>("SpecialOffer", offerSchema);

/** One page view / product view / add-to-cart, batched in from the browser. */
export const ANALYTICS_EVENT_TYPES = ["PAGE_VIEW", "PRODUCT_VIEW", "ADD_TO_CART", "OFFER_CLICK"] as const;
export type AnalyticsEventType = (typeof ANALYTICS_EVENT_TYPES)[number];

export interface AnalyticsEventDoc {
  _id: Types.ObjectId;
  type: AnalyticsEventType;
  visitorId: string;
  userId?: Types.ObjectId | null;
  path?: string | null;
  productId?: Types.ObjectId | null;
  referrer?: string | null;
  createdAt: Date;
}

const analyticsEventSchema = new Schema<AnalyticsEventDoc>(
  {
    type: { type: String, enum: ANALYTICS_EVENT_TYPES, required: true },
    visitorId: { type: String, required: true },
    userId: ref("User", { default: null }),
    path: { type: String, default: null },
    productId: ref("Product", { default: null }),
    referrer: { type: String, default: null },
  },
  { ...baseSchemaOptions, timestamps: { createdAt: true, updatedAt: false } },
);
analyticsEventSchema.index({ createdAt: -1, type: 1 });
analyticsEventSchema.index({ productId: 1, type: 1, createdAt: -1 });
// Raw events are only useful for recent trends; Mongo drops them after 90 days.
analyticsEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });

export const AnalyticsEvent = defineModel<AnalyticsEventDoc>("AnalyticsEvent", analyticsEventSchema);

/** The latest contents of one visitor's cart, so abandoned carts can be followed up. */
export interface CartSnapshotDoc {
  _id: Types.ObjectId;
  visitorId: string;
  userId?: Types.ObjectId | null;
  items: Array<{ productId: Types.ObjectId; name: string; quantity: number; unitPrice: number }>;
  total: number;
  startedAt: Date;
  updatedAt: Date;
}

const cartSnapshotSchema = new Schema<CartSnapshotDoc>(
  {
    visitorId: { type: String, required: true, unique: true },
    userId: ref("User", { default: null, index: true }),
    items: [
      {
        _id: false,
        productId: ref("Product", { required: true }),
        name: { type: String, required: true },
        quantity: { type: Number, required: true },
        unitPrice: { type: Number, required: true },
      },
    ],
    total: { type: Number, default: 0 },
    startedAt: { type: Date, default: Date.now },
  },
  { ...baseSchemaOptions, timestamps: { createdAt: false, updatedAt: true } },
);
cartSnapshotSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 60 });

export const CartSnapshot = defineModel<CartSnapshotDoc>("CartSnapshot", cartSnapshotSchema);

/** A shopper asking the store to source a product it doesn't list. */
export const PRODUCT_REQUEST_STATUSES = ["NEW", "SEARCHING", "FOUND", "UNAVAILABLE"] as const;
export type ProductRequestStatus = (typeof PRODUCT_REQUEST_STATUSES)[number];

export interface ProductRequestDoc {
  _id: Types.ObjectId;
  name: string;
  email: string;
  phone: string;
  productName: string;
  details?: string | null;
  status: ProductRequestStatus;
  /** The catalog product that satisfies the request, once it's been added. */
  linkedProductId?: Types.ObjectId | null;
  adminNote?: string | null;
  /** Set when the admin marks the shopper as told about the outcome. */
  notifiedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const productRequestSchema = new Schema<ProductRequestDoc>(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, required: true },
    productName: { type: String, required: true },
    details: { type: String, default: null },
    status: { type: String, enum: PRODUCT_REQUEST_STATUSES, default: "NEW", index: true },
    linkedProductId: ref("Product", { default: null }),
    adminNote: { type: String, default: null },
    notifiedAt: { type: Date, default: null },
  },
  { ...baseSchemaOptions, timestamps: true },
);
productRequestSchema.index({ createdAt: -1 });

export const ProductRequest = defineModel<ProductRequestDoc>("ProductRequest", productRequestSchema);

/**
 * A flash sale: a set of products sold at a sale price between two moments.
 *
 * While a sale is live, each product's own price is switched to the sale price
 * (and its old price becomes the struck-through "compare at" price), so the
 * cart, checkout and every product page charge exactly what's advertised. The
 * original prices are kept on the item (`original`) and put back when the sale
 * ends — see flashSale.service.ts.
 */
export interface FlashSaleItemDoc {
  productId: Types.ObjectId;
  salePrice: number;
  applied: boolean;
  original?: {
    basePrice: number;
    compareAtPrice: number | null;
    variants: Array<{ variantId: Types.ObjectId; price: number; compareAtPrice: number | null }>;
  } | null;
}

export interface FlashSaleDoc {
  _id: Types.ObjectId;
  name: string;
  isActive: boolean;
  startsAt: Date;
  endsAt: Date;
  items: FlashSaleItemDoc[];
  createdAt: Date;
  updatedAt: Date;
}

const flashSaleSchema = new Schema<FlashSaleDoc>(
  {
    name: { type: String, required: true },
    isActive: { type: Boolean, default: true },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    items: [
      {
        _id: false,
        productId: ref("Product", { required: true }),
        salePrice: { type: Number, required: true, min: 0 },
        applied: { type: Boolean, default: false },
        original: {
          type: new Schema(
            {
              basePrice: Number,
              compareAtPrice: { type: Number, default: null },
              variants: [
                {
                  _id: false,
                  variantId: ref("ProductVariant", { required: true }),
                  price: Number,
                  compareAtPrice: { type: Number, default: null },
                },
              ],
            },
            { _id: false },
          ),
          default: null,
        },
      },
    ],
  },
  { ...baseSchemaOptions, timestamps: true },
);
flashSaleSchema.index({ endsAt: 1, startsAt: 1 });

export const FlashSale = defineModel<FlashSaleDoc>("FlashSale", flashSaleSchema);


/** Which automatic emails are switched on. Missing keys count as on. */
export const EMAIL_EVENTS = [
  "welcome",
  "orderPlaced",
  "receiptReceived",
  "paymentConfirmed",
  "orderProcessing",
  "orderShipped",
  "orderDelivered",
  "orderCancelled",
  "receiptRejected",
  "productRequestFound",
  "adminNewOrder",
  "adminReceiptUploaded",
] as const;
export type EmailEvent = (typeof EMAIL_EVENTS)[number];

/** Email (Resend) configuration, editable from the admin panel. One document. */
export interface EmailSettingDoc {
  _id: Types.ObjectId;
  key: string;
  /** AES-GCM encrypted Resend API key (see lib/crypto encryptSecret). */
  apiKeyEnc?: string | null;
  apiKeyHint?: string | null;
  fromName?: string | null;
  fromEmail?: string | null;
  replyTo?: string | null;
  /** Where "new order" / "receipt uploaded" alerts go. */
  adminNotifyEmail?: string | null;
  enabled: boolean;
  events: Record<string, boolean>;
  updatedAt: Date;
}

const emailSettingSchema = new Schema<EmailSettingDoc>(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    apiKeyEnc: { type: String, default: null },
    apiKeyHint: { type: String, default: null },
    fromName: { type: String, default: null },
    fromEmail: { type: String, default: null },
    replyTo: { type: String, default: null },
    adminNotifyEmail: { type: String, default: null },
    enabled: { type: Boolean, default: true },
    events: { type: Schema.Types.Mixed, default: {} },
  },
  { ...baseSchemaOptions, timestamps: { createdAt: false, updatedAt: true }, minimize: false },
);

export const EmailSetting = defineModel<EmailSettingDoc>("EmailSetting", emailSettingSchema);

/** Every email the store tries to send, for the admin's delivery log. */
export interface EmailLogDoc {
  _id: Types.ObjectId;
  to: string;
  subject: string;
  type: string;
  status: "SENT" | "FAILED" | "SKIPPED";
  providerId?: string | null;
  error?: string | null;
  campaignId?: Types.ObjectId | null;
  createdAt: Date;
}

const emailLogSchema = new Schema<EmailLogDoc>(
  {
    to: { type: String, required: true, index: true },
    subject: { type: String, required: true },
    type: { type: String, required: true, index: true },
    status: { type: String, enum: ["SENT", "FAILED", "SKIPPED"], required: true, index: true },
    providerId: { type: String, default: null },
    error: { type: String, default: null },
    campaignId: ref("EmailCampaign", { default: null, index: true }),
  },
  { ...baseSchemaOptions, timestamps: { createdAt: true, updatedAt: false } },
);
emailLogSchema.index({ createdAt: -1 });
emailLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 120 });

export const EmailLog = defineModel<EmailLogDoc>("EmailLog", emailLogSchema);

export const CAMPAIGN_AUDIENCES = ["ALL_CUSTOMERS", "NEWSLETTER", "BUYERS", "EVERYONE"] as const;
export type CampaignAudience = (typeof CAMPAIGN_AUDIENCES)[number];

/** A marketing email / broadcast composed in the admin panel. */
export interface EmailCampaignDoc {
  _id: Types.ObjectId;
  subject: string;
  preheader?: string | null;
  /** Plain text with blank-line paragraphs; {{firstName}} is replaced per recipient. */
  body: string;
  imageUrl?: string | null;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  audience: CampaignAudience;
  status: "DRAFT" | "SENDING" | "SENT";
  /** Frozen when sending starts, so progress survives across serverless calls. */
  recipients: string[];
  cursor: number;
  sentCount: number;
  failedCount: number;
  startedAt?: Date | null;
  finishedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const emailCampaignSchema = new Schema<EmailCampaignDoc>(
  {
    subject: { type: String, required: true, trim: true },
    preheader: { type: String, default: null },
    body: { type: String, required: true },
    imageUrl: { type: String, default: null },
    ctaLabel: { type: String, default: null },
    ctaUrl: { type: String, default: null },
    audience: { type: String, enum: CAMPAIGN_AUDIENCES, default: "ALL_CUSTOMERS" },
    status: { type: String, enum: ["DRAFT", "SENDING", "SENT"], default: "DRAFT", index: true },
    recipients: { type: [String], default: [] },
    cursor: { type: Number, default: 0 },
    sentCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
  },
  { ...baseSchemaOptions, timestamps: true },
);

export const EmailCampaign = defineModel<EmailCampaignDoc>("EmailCampaign", emailCampaignSchema);
