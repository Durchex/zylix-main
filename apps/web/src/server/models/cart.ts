import "server-only";
import { Schema, type Types } from "mongoose";
import { baseSchemaOptions, defineModel, ref, requiredMoney } from "./base";

export interface CartDoc {
  _id: Types.ObjectId;
  userId?: Types.ObjectId | null;
  sessionId?: string | null;
  currency: string;
  createdAt: Date;
  updatedAt: Date;
}

const cartSchema = new Schema<CartDoc>(
  {
    // A cart belongs to a user OR to a guest session, never both, so each of
    // these is left unset (not null) when it does not apply. Uniqueness is
    // enforced by the partial indexes below, which ignore missing/null values.
    userId: ref("User", {}),
    sessionId: { type: String },
    currency: { type: String, default: "NGN" },
  },
  { ...baseSchemaOptions, timestamps: true },
);

cartSchema.index(
  { userId: 1 },
  { name: "cart_user_unique", unique: true, partialFilterExpression: { userId: { $type: "objectId" } } },
);
cartSchema.index(
  { sessionId: 1 },
  { name: "cart_session_unique", unique: true, partialFilterExpression: { sessionId: { $type: "string" } } },
);

export const Cart = defineModel<CartDoc>("Cart", cartSchema);

let cartIndexesFixed: Promise<void> | undefined;

/**
 * The first version of this collection used sparse unique indexes on
 * `userId` and `sessionId` with `default: null`. A sparse index still counts an
 * explicit null as a value, so the second account to sign up hit
 * "sessionId is already taken". Drop those, clear the stored nulls, and build
 * the partial indexes. Runs once per server instance.
 */
export function ensureCartIndexes(): Promise<void> {
  cartIndexesFixed ??= (async () => {
    try {
      for (const name of ["sessionId_1", "userId_1"]) {
        try {
          await Cart.collection.dropIndex(name);
        } catch {
          // already gone, or never existed
        }
      }
      await Cart.collection.updateMany({ sessionId: null }, { $unset: { sessionId: "" } });
      await Cart.collection.updateMany({ userId: null }, { $unset: { userId: "" } });
      await Cart.createIndexes();
    } catch (err) {
      cartIndexesFixed = undefined;
      console.error("[cart] could not fix indexes", err);
    }
  })();
  return cartIndexesFixed;
}

export interface CartItemDoc {
  _id: Types.ObjectId;
  cartId: Types.ObjectId;
  productId: Types.ObjectId;
  variantId?: Types.ObjectId | null;
  quantity: number;
  priceAtAdd: number;
  addedAt: Date;
}

const cartItemSchema = new Schema<CartItemDoc>(
  {
    cartId: ref("Cart", { required: true, index: true }),
    productId: ref("Product", { required: true }),
    variantId: ref("ProductVariant", { default: null }),
    quantity: { type: Number, default: 1, min: 1 },
    priceAtAdd: requiredMoney,
    addedAt: { type: Date, default: Date.now },
  },
  baseSchemaOptions,
);

// Prisma's @@unique([cartId, productId, variantId]). A null variantId
// participates in the key here exactly as it did in Postgres: the same
// product with no variant can only appear once per cart.
cartItemSchema.index({ cartId: 1, productId: 1, variantId: 1 }, { unique: true });

export const CartItem = defineModel<CartItemDoc>("CartItem", cartItemSchema);

export interface WishlistDoc {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  createdAt: Date;
}

const wishlistSchema = new Schema<WishlistDoc>(
  { userId: ref("User", { required: true, unique: true }) },
  { ...baseSchemaOptions, timestamps: { createdAt: true, updatedAt: false } },
);

export const Wishlist = defineModel<WishlistDoc>("Wishlist", wishlistSchema);

export interface WishlistItemDoc {
  _id: Types.ObjectId;
  wishlistId: Types.ObjectId;
  productId: Types.ObjectId;
  variantId?: Types.ObjectId | null;
  addedAt: Date;
}

const wishlistItemSchema = new Schema<WishlistItemDoc>(
  {
    wishlistId: ref("Wishlist", { required: true, index: true }),
    productId: ref("Product", { required: true }),
    variantId: ref("ProductVariant", { default: null }),
    addedAt: { type: Date, default: Date.now },
  },
  baseSchemaOptions,
);

wishlistItemSchema.index({ wishlistId: 1, productId: 1, variantId: 1 }, { unique: true });

export const WishlistItem = defineModel<WishlistItemDoc>("WishlistItem", wishlistItemSchema);

export interface CompareItemDoc {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  productId: Types.ObjectId;
  variantId?: Types.ObjectId | null;
  addedAt: Date;
}

const compareItemSchema = new Schema<CompareItemDoc>(
  {
    userId: ref("User", { required: true, index: true }),
    productId: ref("Product", { required: true }),
    variantId: ref("ProductVariant", { default: null }),
    addedAt: { type: Date, default: Date.now },
  },
  baseSchemaOptions,
);

compareItemSchema.index({ userId: 1, productId: 1, variantId: 1 }, { unique: true });

export const CompareItem = defineModel<CompareItemDoc>("CompareItem", compareItemSchema);
