import "server-only";
import { Types } from "mongoose";
import {
  Address,
  Order,
  OrderItem,
  Payment,
  User,
  type AddressDoc,
  type OrderDoc,
  type OrderItemDoc,
  type UserDoc,
} from "@/server/models";
import { formatPrice } from "@/lib/utils";
import { paymentSettingsService } from "@/server/services/payment/settings.service";
import { getEmailConfig } from "./config";
import { deliver, inBackground } from "./send";
import { baseUrl, button, escapeHtml, infoBox, layout, paragraphs } from "./templates";

interface OrderCtx {
  order: OrderDoc;
  items: OrderItemDoc[];
  email: string | null;
  firstName: string;
  address: AddressDoc | null;
  provider: string | null;
}

async function loadOrder(orderId: string | Types.ObjectId): Promise<OrderCtx | null> {
  const order = await Order.findById(orderId).lean<OrderDoc>();
  if (!order) return null;
  const [items, user, address, payment] = await Promise.all([
    OrderItem.find({ orderId: order._id }).lean<OrderItemDoc[]>(),
    order.userId ? User.findById(order.userId).select("email firstName").lean<UserDoc>() : null,
    order.shippingAddressId ? Address.findById(order.shippingAddressId).lean<AddressDoc>() : null,
    Payment.findOne({ orderId: order._id }).select("provider").sort({ createdAt: -1 }).lean(),
  ]);
  return {
    order,
    items,
    email: user?.email ?? order.guestEmail ?? address?.email ?? null,
    firstName: user?.firstName ?? address?.fullName?.split(" ")[0] ?? "there",
    address,
    provider: payment?.provider ?? null,
  };
}

const money = (n: number, currency = "NGN") => formatPrice(n, currency);
const trackUrl = (orderNumber: string) => `${baseUrl()}/support/order-tracking?order=${encodeURIComponent(orderNumber)}`;

function itemsHtml(ctx: OrderCtx): string {
  const rows = ctx.items
    .map(
      (i) =>
        `<tr><td style="padding:6px 0;font-size:14px">${escapeHtml(i.productNameSnapshot)} <span style="color:#6b7280">× ${i.quantity}</span>${(i.offerGifts ?? []).map((g) => `<br><span style="color:#c2410c;font-size:13px">🎁 Free gift: ${escapeHtml(g.name)} × ${g.quantity}</span>`).join("")}</td><td style="padding:6px 0;text-align:right;font-size:14px;font-weight:600">${escapeHtml(money(Number(i.subtotal), ctx.order.currency))}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" style="border-top:1px solid #e5e7eb;margin:12px 0"><tbody>${rows}</tbody></table>`;
}

function orderSummary(ctx: OrderCtx): string {
  const o = ctx.order;
  return (
    itemsHtml(ctx) +
    infoBox([
      ["Order number", o.orderNumber],
      ["Delivery", Number(o.shippingFee) === 0 ? "Free" : money(Number(o.shippingFee), o.currency)],
      ["Total", money(Number(o.total), o.currency)],
    ])
  );
}

async function toCustomer(ctx: OrderCtx, event: Parameters<typeof deliver>[0]["event"], type: string, subject: string, inner: string, preheader: string) {
  if (!ctx.email) return;
  await deliver({ to: ctx.email, subject, html: layout(inner, { preheader }), type, event });
}

async function toAdmin(subject: string, inner: string, type: string, event: "adminNewOrder" | "adminReceiptUploaded") {
  const cfg = await getEmailConfig();
  if (!cfg.adminNotifyEmail) return;
  await deliver({ to: cfg.adminNotifyEmail, subject, html: layout(inner), type, event });
}

/** Right after an order is placed (and, for instant payments like the wallet, already paid). */
export function notifyOrderCreated(orderId: string | Types.ObjectId): void {
  inBackground(async () => {
    const ctx = await loadOrder(orderId);
    if (!ctx) return;
    const o = ctx.order;
    const paid = o.status === "PAID";

    if (paid) {
      await toCustomer(
        ctx, "paymentConfirmed", "paymentConfirmed", `Payment confirmed — order ${o.orderNumber}`,
        `<h2 style="margin:0 0 12px;color:#111827">Thank you, ${escapeHtml(ctx.firstName)}!</h2>${paragraphs("Your payment was received and your order is confirmed. We'll let you know as soon as it's on its way.")}${orderSummary(ctx)}${button("Track your order", trackUrl(o.orderNumber))}`,
        "Your payment was received.",
      );
    } else if (ctx.provider === "BANK_TRANSFER") {
      const bank = await paymentSettingsService.getBankTransferDetails();
      const bankBox = bank
        ? infoBox([
            ["Bank", bank.bankName],
            ...(bank.accountName ? ([["Account name", bank.accountName]] as Array<[string, string]>) : []),
            ["Account number", bank.accountNumber],
            ["Amount", money(Number(o.total), o.currency)],
            ["Reference", o.orderNumber],
          ])
        : "";
      await toCustomer(
        ctx, "orderPlaced", "orderPlaced", `We've received your order ${o.orderNumber} — complete your bank transfer`,
        `<h2 style="margin:0 0 12px;color:#111827">Thanks for your order, ${escapeHtml(ctx.firstName)}!</h2>${paragraphs("To confirm it, please transfer the total to the account below, then upload your payment receipt so we can verify it.")}${bankBox}${bank?.instructions ? paragraphs(bank.instructions) : ""}${button("Upload your receipt", `${baseUrl()}/checkout/confirmation/${String(o._id)}`)}${orderSummary(ctx)}`,
        "Transfer the total and upload your receipt to confirm.",
      );
    } else {
      await toCustomer(
        ctx, "orderPlaced", "orderPlaced", `We've received your order ${o.orderNumber}`,
        `<h2 style="margin:0 0 12px;color:#111827">Thanks for your order, ${escapeHtml(ctx.firstName)}!</h2>${paragraphs("We've received your order and we're waiting for your payment to be confirmed.")}${orderSummary(ctx)}${button("Track your order", trackUrl(o.orderNumber))}`,
        "We've received your order.",
      );
    }

    await toAdmin(
      `New order ${o.orderNumber} — ${money(Number(o.total), o.currency)}`,
      `<h2 style="margin:0 0 12px">New order ${escapeHtml(o.orderNumber)}</h2>${paragraphs(`${ctx.firstName} placed an order paid by ${(ctx.provider ?? "unknown").replace("_", " ").toLowerCase()}${paid ? " (paid)" : " (awaiting payment)"}.`)}${orderSummary(ctx)}${button("Open order", `${baseUrl()}/admin/orders/${String(o._id)}`)}`,
      "adminNewOrder",
      "adminNewOrder",
    );
  });
}

/** After an admin (or a payment webhook) moves an order to a new status. */
export function notifyOrderStatus(orderId: string | Types.ObjectId, status: string, note?: string | null): void {
  inBackground(async () => {
    const ctx = await loadOrder(orderId);
    if (!ctx) return;
    const o = ctx.order;
    const noteHtml = note ? `<p style="margin:0 0 14px;padding:10px 14px;background:#fff7ed;border-radius:10px;line-height:1.5"><strong>Note from our team:</strong> ${escapeHtml(note)}</p>` : "";
    const track = button("Track your order", trackUrl(o.orderNumber));

    switch (status) {
      case "PAID":
        return toCustomer(ctx, "paymentConfirmed", "paymentConfirmed", `Payment confirmed — order ${o.orderNumber}`,
          `<h2 style="margin:0 0 12px;color:#111827">Payment confirmed ✓</h2>${paragraphs(`Hi ${ctx.firstName}, we've confirmed your payment. We'll start preparing your order right away.`)}${noteHtml}${orderSummary(ctx)}${track}`,
          "We've confirmed your payment.");
      case "PROCESSING":
        return toCustomer(ctx, "orderProcessing", "orderProcessing", `We're preparing your order ${o.orderNumber}`,
          `<h2 style="margin:0 0 12px;color:#111827">Your order is being prepared</h2>${paragraphs(`Hi ${ctx.firstName}, your order is being packed and will ship soon.`)}${noteHtml}${track}`,
          "Your order is being prepared.");
      case "SHIPPED": {
        const trackingRows: Array<[string, string]> = [["Order number", o.orderNumber]];
        if (o.carrier) trackingRows.push(["Carrier", o.carrier]);
        if (o.trackingNumber) trackingRows.push(["Tracking number", o.trackingNumber]);
        return toCustomer(ctx, "orderShipped", "orderShipped", `Your order ${o.orderNumber} is on its way`,
          `<h2 style="margin:0 0 12px;color:#111827">Your order is on its way 🚚</h2>${paragraphs(`Hi ${ctx.firstName}, good news — your order has shipped.`)}${infoBox(trackingRows)}${noteHtml}${o.trackingUrl ? button("Track delivery", o.trackingUrl) : track}`,
          "Your order has shipped.");
      }
      case "DELIVERED":
        return toCustomer(ctx, "orderDelivered", "orderDelivered", `Your order ${o.orderNumber} was delivered`,
          `<h2 style="margin:0 0 12px;color:#111827">Delivered 🎉</h2>${paragraphs(`Hi ${ctx.firstName}, your order has been delivered. We hope you love it! If anything isn't right, just reply to this email.`)}${noteHtml}`,
          "Your order has been delivered.");
      case "CANCELLED":
      case "REFUNDED":
        return toCustomer(ctx, "orderCancelled", "orderCancelled", `Your order ${o.orderNumber} was ${status === "REFUNDED" ? "refunded" : "cancelled"}`,
          `<h2 style="margin:0 0 12px;color:#111827">Order ${status === "REFUNDED" ? "refunded" : "cancelled"}</h2>${paragraphs(`Hi ${ctx.firstName}, your order ${o.orderNumber} has been ${status === "REFUNDED" ? "refunded" : "cancelled"}. If you didn't expect this, please reply to this email or WhatsApp us.`)}${noteHtml}`,
          `Your order was ${status === "REFUNDED" ? "refunded" : "cancelled"}.`);
    }
  });
}

/** Customer uploaded a bank-transfer receipt: acknowledge it, and alert the store. */
export function notifyReceiptUploaded(orderId: string | Types.ObjectId): void {
  inBackground(async () => {
    const ctx = await loadOrder(orderId);
    if (!ctx) return;
    const o = ctx.order;
    await toCustomer(ctx, "receiptReceived", "receiptReceived", `We got your payment receipt — order ${o.orderNumber}`,
      `<h2 style="margin:0 0 12px;color:#111827">Receipt received</h2>${paragraphs(`Hi ${ctx.firstName}, thanks — we've received your payment receipt and we're checking it now. You'll get another email as soon as your payment is confirmed (usually within 1 business day).`)}${infoBox([["Order number", o.orderNumber], ["Amount", money(Number(o.total), o.currency)]])}`,
      "We're checking your payment now.");
    await toAdmin(`Receipt uploaded — order ${o.orderNumber}`,
      `<h2 style="margin:0 0 12px">Receipt uploaded</h2>${paragraphs(`${ctx.firstName} uploaded a payment receipt for ${o.orderNumber} (${money(Number(o.total), o.currency)}). Check it against your bank account and confirm the payment.`)}${button("Review receipt", `${baseUrl()}/admin/orders/${String(o._id)}`)}`,
      "adminReceiptUploaded", "adminReceiptUploaded");
  });
}

export function notifyReceiptRejected(orderId: string | Types.ObjectId, reason: string): void {
  inBackground(async () => {
    const ctx = await loadOrder(orderId);
    if (!ctx) return;
    const o = ctx.order;
    await toCustomer(ctx, "receiptRejected", "receiptRejected", `Please re-upload your payment receipt — order ${o.orderNumber}`,
      `<h2 style="margin:0 0 12px;color:#111827">We couldn't accept your receipt</h2>${paragraphs(`Hi ${ctx.firstName}, we weren't able to confirm your payment from the receipt you uploaded.`)}<p style="margin:0 0 14px;padding:10px 14px;background:#fef2f2;border-radius:10px"><strong>Reason:</strong> ${escapeHtml(reason)}</p>${paragraphs("Please upload a clear receipt (or a screenshot of the successful transfer) and we'll check it again.")}${button("Upload a new receipt", `${baseUrl()}/checkout/confirmation/${String(o._id)}`)}`,
      "Please upload your receipt again.");
  });
}

export function notifyWelcome(to: string, firstName: string): void {
  inBackground(async () => {
    await deliver({
      to, type: "welcome", event: "welcome", subject: "Welcome to ZylixStore",
      html: layout(`<h2 style="margin:0 0 12px;color:#111827">Welcome, ${escapeHtml(firstName)}! 👋</h2>${paragraphs("Thanks for creating your ZylixStore account. Shop original TVs, fridges, air conditioners, audio and kitchen appliances — with warranty and fast delivery.")}${button("Start shopping", `${baseUrl()}/shop`)}`, { preheader: "Your account is ready." }),
    });
  });
}

export function notifyProductRequestFound(to: string, name: string, productName: string, productSlug: string | null, note?: string | null): void {
  inBackground(async () => {
    const link = productSlug ? `${baseUrl()}/products/${productSlug}` : `${baseUrl()}/shop`;
    await deliver({
      to, type: "productRequestFound", event: "productRequestFound", subject: `Good news — we found "${productName}"`,
      html: layout(`<h2 style="margin:0 0 12px;color:#111827">We found it, ${escapeHtml(name.split(" ")[0] || "there")}!</h2>${paragraphs(`You asked us to find "${productName}" and it's now available on ZylixStore.`)}${note ? paragraphs(note) : ""}${button("View the product", link)}`, { preheader: `"${productName}" is now on ZylixStore.` }),
    });
  });
}
