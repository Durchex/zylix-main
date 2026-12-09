import "server-only";
import { Types } from "mongoose";
import { z } from "zod";
import {
  AnalyticsEvent,
  CartSnapshot,
  Order,
  Product,
  ProductImage,
  User,
  ANALYTICS_EVENT_TYPES,
} from "@/server/models";

const objectId = z.string().regex(/^[a-f0-9]{24}$/i);

export const collectSchema = z.object({
  visitorId: z.string().min(8).max(64),
  events: z
    .array(
      z.object({
        type: z.enum(ANALYTICS_EVENT_TYPES),
        path: z.string().max(300).optional(),
        productId: objectId.optional(),
        referrer: z.string().max(300).optional(),
      }),
    )
    .max(25)
    .default([]),
  // Latest cart contents; an empty list means the visitor emptied it or ordered.
  cart: z
    .object({
      items: z
        .array(
          z.object({
            productId: objectId,
            name: z.string().max(200),
            quantity: z.number().int().min(1).max(999),
            unitPrice: z.number().min(0),
          }),
        )
        .max(50),
    })
    .optional(),
});
export type CollectInput = z.infer<typeof collectSchema>;

const PRODUCT_PATH = /^\/products\/([a-z0-9-]+)\/?$/i;

export const analyticsService = {
  async collect(input: CollectInput, userId: string | null) {
    const docs = [];
    const slugs = new Set<string>();
    for (const e of input.events) {
      const m = e.type === "PRODUCT_VIEW" && !e.productId ? PRODUCT_PATH.exec(e.path ?? "") : null;
      if (m) slugs.add(m[1]);
    }
    const bySlug = new Map<string, string>();
    if (slugs.size) {
      const found = await Product.find({ slug: { $in: [...slugs] } }).select("_id slug").lean();
      for (const p of found) bySlug.set(p.slug, String(p._id));
    }
    for (const e of input.events) {
      let productId = e.productId ?? null;
      if (e.type === "PRODUCT_VIEW" && !productId) {
        const m = PRODUCT_PATH.exec(e.path ?? "");
        productId = m ? (bySlug.get(m[1]) ?? null) : null;
        if (!productId) continue;
      }
      docs.push({
        type: e.type,
        visitorId: input.visitorId,
        userId: userId ?? null,
        path: e.path ?? null,
        productId,
        referrer: e.referrer ?? null,
      });
    }
    if (docs.length) await AnalyticsEvent.insertMany(docs, { ordered: false });

    if (input.cart) {
      if (input.cart.items.length === 0) {
        await CartSnapshot.deleteOne({ visitorId: input.visitorId });
      } else {
        const total = input.cart.items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
        await CartSnapshot.updateOne(
          { visitorId: input.visitorId },
          {
            $set: { items: input.cart.items, total, ...(userId ? { userId } : {}) },
            $setOnInsert: { startedAt: new Date() },
          },
          { upsert: true },
        );
      }
    } else if (userId) {
      // Signing in on a device with an existing snapshot links it to the account.
      await CartSnapshot.updateOne({ visitorId: input.visitorId, userId: null }, { $set: { userId } });
    }
  },

  async report(days: number) {
    const since = new Date(Date.now() - days * 86_400_000);
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const match = { createdAt: { $gte: since } };

    const [totals, today, daily, topViewed, topCarted, topPages, topReferrers, snapshots] = await Promise.all([
      AnalyticsEvent.aggregate([
        { $match: { ...match, type: "PAGE_VIEW" } },
        { $group: { _id: "$visitorId", views: { $sum: 1 } } },
        { $group: { _id: null, visitors: { $sum: 1 }, pageViews: { $sum: "$views" } } },
      ]),
      AnalyticsEvent.aggregate([
        { $match: { createdAt: { $gte: startOfToday }, type: "PAGE_VIEW" } },
        { $group: { _id: "$visitorId" } },
        { $count: "visitors" },
      ]),
      AnalyticsEvent.aggregate([
        { $match: { ...match, type: "PAGE_VIEW" } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Africa/Lagos" } },
            visitors: { $addToSet: "$visitorId" },
            pageViews: { $sum: 1 },
          },
        },
        { $project: { visitors: { $size: "$visitors" }, pageViews: 1 } },
        { $sort: { _id: 1 } },
      ]),
      AnalyticsEvent.aggregate([
        { $match: { ...match, type: "PRODUCT_VIEW", productId: { $ne: null } } },
        { $group: { _id: "$productId", views: { $sum: 1 }, visitors: { $addToSet: "$visitorId" } } },
        { $project: { views: 1, visitors: { $size: "$visitors" } } },
        { $sort: { views: -1 } },
        { $limit: 10 },
      ]),
      AnalyticsEvent.aggregate([
        { $match: { ...match, type: "ADD_TO_CART", productId: { $ne: null } } },
        { $group: { _id: "$productId", adds: { $sum: 1 }, visitors: { $addToSet: "$visitorId" } } },
        { $project: { adds: 1, visitors: { $size: "$visitors" } } },
        { $sort: { adds: -1 } },
        { $limit: 10 },
      ]),
      AnalyticsEvent.aggregate([
        { $match: { ...match, type: "PAGE_VIEW" } },
        { $group: { _id: "$path", views: { $sum: 1 } } },
        { $sort: { views: -1 } },
        { $limit: 10 },
      ]),
      AnalyticsEvent.aggregate([
        { $match: { ...match, type: "PAGE_VIEW", referrer: { $nin: [null, ""] } } },
        { $group: { _id: "$referrer", visits: { $sum: 1 } } },
        { $sort: { visits: -1 } },
        { $limit: 8 },
      ]),
      CartSnapshot.find({ updatedAt: { $lt: new Date(Date.now() - 3_600_000) } })
        .sort({ updatedAt: -1 })
        .limit(200)
        .lean(),
    ]);

    const productIds = [...topViewed, ...topCarted].map((r) => String(r._id));
    const products = await Product.find({ _id: { $in: productIds } }).select("_id name slug").lean();
    const images = await ProductImage.find({ productId: { $in: productIds } }).sort({ sortOrder: 1 }).lean();
    const nameById = new Map(products.map((p) => [String(p._id), p]));
    const imageById = new Map<string, string>();
    for (const i of images) if (!imageById.has(String(i.productId))) imageById.set(String(i.productId), i.url);
    const decorate = <T extends { _id: unknown }>(rows: T[]) =>
      rows.map((r) => {
        const p = nameById.get(String(r._id));
        return { ...r, id: String(r._id), name: p?.name ?? "(deleted product)", slug: p?.slug ?? null, imageUrl: imageById.get(String(r._id)) ?? null };
      });

    // Abandoned = has items, idle for an hour, and hasn't ordered since starting it.
    const userIds = snapshots.filter((s) => s.userId).map((s) => s.userId as Types.ObjectId);
    const [users, orders] = await Promise.all([
      User.find({ _id: { $in: userIds } }).select("_id email phone firstName lastName").lean(),
      Order.find({ userId: { $in: userIds } }).select("userId placedAt").lean(),
    ]);
    const userById = new Map(users.map((u) => [String(u._id), u]));
    const abandoned = [];
    let guestCarts = 0;
    let guestValue = 0;
    for (const s of snapshots) {
      if (s.items.length === 0) continue;
      if (!s.userId) {
        guestCarts += 1;
        guestValue += s.total;
        continue;
      }
      const ordered = orders.some((o) => String(o.userId) === String(s.userId) && o.placedAt >= s.startedAt);
      if (ordered) continue;
      const u = userById.get(String(s.userId));
      if (!u) continue;
      abandoned.push({
        id: String(s._id),
        name: `${u.firstName} ${u.lastName}`.trim(),
        email: u.email,
        phone: u.phone ?? null,
        items: s.items.map((i) => ({ name: i.name, quantity: i.quantity, unitPrice: i.unitPrice })),
        total: s.total,
        updatedAt: s.updatedAt,
      });
    }

    return {
      days,
      visitors: totals[0]?.visitors ?? 0,
      pageViews: totals[0]?.pageViews ?? 0,
      visitorsToday: today[0]?.visitors ?? 0,
      daily: daily.map((d) => ({ date: d._id as string, visitors: d.visitors as number, pageViews: d.pageViews as number })),
      topViewed: decorate(topViewed),
      topCarted: decorate(topCarted),
      topPages: topPages.map((p) => ({ path: p._id as string, views: p.views as number })),
      topReferrers: topReferrers.map((r) => ({ referrer: r._id as string, visits: r.visits as number })),
      abandonedCarts: abandoned,
      guestAbandoned: { carts: guestCarts, value: guestValue },
    };
  },
};
