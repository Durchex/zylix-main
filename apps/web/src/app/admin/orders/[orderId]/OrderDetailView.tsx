"use client";

import { useEffect, useState } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Select } from "@/components/ui/Select";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Skeleton } from "@/components/ui/Skeleton";
import Image from "next/image";
import { formatPrice } from "@/lib/utils";
import { adminOrdersApi } from "@/lib/api/admin";
import { ApiRequestError } from "@/lib/api-client";
import type { AdminOrderDetail, OrderStatus } from "@/types/admin";

const STATUS_OPTIONS: OrderStatus[] = [
  "PENDING",
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
];

export function OrderDetailView({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus>("PENDING");
  const [isUpdating, setIsUpdating] = useState(false);
  const [trackingNumber, setTrackingNumber] = useState("");
  const [carrier, setCarrier] = useState("");
  const [isUpdatingTracking, setIsUpdatingTracking] = useState(false);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [isBooking, setIsBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);

  useEffect(() => {
    adminOrdersApi
      .getById(orderId)
      .then((res) => {
        setOrder(res.order);
        setNextStatus(res.order.status);
        setTrackingNumber(res.order.trackingNumber ?? "");
        setCarrier(res.order.carrier ?? "");
      })
      .catch((err) => setError(err instanceof ApiRequestError ? err.message : "Something went wrong."));
  }, [orderId]);

  async function handleUpdateStatus() {
    setIsUpdating(true);
    setError(null);
    try {
      const res = await adminOrdersApi.updateStatus(orderId, nextStatus, statusNote.trim() || undefined);
      setOrder(res.order);
      setNextStatus(res.order.status);
      setStatusNote("");
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : `Couldn't reach the server (${err instanceof Error ? err.message : "network error"}). Check your connection and try again.`,
      );
    } finally {
      setIsUpdating(false);
    }
  }

  async function confirmPayment() {
    if (!confirm("Confirm that the money for this order has been received?")) return;
    setPaymentBusy(true);
    setError(null);
    try {
      const res = await adminOrdersApi.updateStatus(orderId, "PAID", "Payment confirmed");
      setOrder(res.order);
      setNextStatus(res.order.status);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong.");
    } finally {
      setPaymentBusy(false);
    }
  }

  async function rejectReceipt() {
    if (!rejectReason.trim()) return setError("Say why the receipt is being rejected so the customer knows what to fix.");
    setPaymentBusy(true);
    setError(null);
    try {
      const res = await adminOrdersApi.rejectReceipt(orderId, rejectReason.trim());
      setOrder(res.order);
      setRejectReason("");
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong.");
    } finally {
      setPaymentBusy(false);
    }
  }

  async function handleUpdateTracking() {
    setIsUpdatingTracking(true);
    setTrackingError(null);
    try {
      const res = await adminOrdersApi.updateTracking(orderId, trackingNumber, carrier);
      setOrder(res.order);
    } catch (err) {
      setTrackingError(err instanceof ApiRequestError ? err.message : "Something went wrong.");
    } finally {
      setIsUpdatingTracking(false);
    }
  }

  async function handleBookShipment() {
    if (!confirm("Book this shipment? This charges your Shipbubble wallet balance.")) return;

    setIsBooking(true);
    setBookingError(null);
    try {
      await adminOrdersApi.bookShipment(orderId);
      // Re-read rather than patching locally: booking also moves the order's
      // status and writes a history entry, and the fresh copy carries both.
      const res = await adminOrdersApi.getById(orderId);
      setOrder(res.order);
      setNextStatus(res.order.status);
      setTrackingNumber(res.order.trackingNumber ?? "");
      setCarrier(res.order.carrier ?? "");
    } catch (err) {
      setBookingError(err instanceof ApiRequestError ? err.message : "Something went wrong.");
    } finally {
      setIsBooking(false);
    }
  }

  if (error && !order) {
    return <Alert variant="error">{error}</Alert>;
  }

  if (!order) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && <Alert variant="error">{error}</Alert>}

      <Card>
        <CardHeader className="flex items-center justify-between">
          <p className="font-semibold text-ink-900">{order.orderNumber}</p>
          <Badge variant="brand">{order.status}</Badge>
        </CardHeader>
        <CardBody className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-neutral-500">Customer</span>
            <span className="text-ink-900">
              {order.user ? `${order.user.firstName} ${order.user.lastName} (${order.user.email})` : "Guest"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Placed</span>
            <span className="text-ink-900">{new Date(order.placedAt).toLocaleString("en-NG")}</span>
          </div>
          {order.shippingAddress && (
            <div className="flex justify-between">
              <span className="text-neutral-500">Shipping to</span>
              <span className="text-ink-900">
                {order.shippingAddress.fullName}, {order.shippingAddress.line1},{" "}
                {order.shippingAddress.city}, {order.shippingAddress.state}
              </span>
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <p className="font-semibold text-ink-900">Items</p>
        </CardHeader>
        <CardBody className="divide-y divide-neutral-200 p-0">
          {order.items.map((item) => (
            <div key={item.id} className="p-4 text-sm">
              <div className="flex justify-between">
                <div>
                  <p className="font-medium text-ink-900">
                    {item.productNameSnapshot}
                    {item.offerGifts?.length ? <Badge variant="brand" className="ml-2">★ Special offer</Badge> : null}
                  </p>
                  <p className="text-neutral-500">
                    {item.skuSnapshot} × {item.quantity}
                  </p>
                </div>
                <p className="text-ink-900">{formatPrice(Number(item.subtotal), order.currency)}</p>
              </div>
              {item.offerGifts?.length ? (
                <div className="mt-3 rounded-xl border border-orange-200 bg-orange-50 p-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-orange-700">Free gifts to pack with this item</p>
                  <ul className="mt-2 space-y-2">
                    {item.offerGifts.map((g, i) => (
                      <li key={i} className="flex items-center gap-3">
                        {g.imageUrl && <img src={g.imageUrl} alt="" className="h-10 w-10 rounded-lg bg-white object-contain" />}
                        <span className="font-medium text-ink-900">{g.name}</span>
                        <span className="ml-auto text-xs font-semibold text-orange-700">× {g.quantity} · FREE</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ))}
        </CardBody>
        <CardBody className="space-y-1 border-t border-neutral-200 text-sm">
          <div className="flex justify-between">
            <span className="text-neutral-500">Subtotal</span>
            <span className="text-ink-900">{formatPrice(Number(order.subtotal), order.currency)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Shipping</span>
            <span className="text-ink-900">{formatPrice(Number(order.shippingFee), order.currency)}</span>
          </div>
          <div className="flex justify-between font-semibold">
            <span className="text-ink-900">Total</span>
            <span className="text-ink-900">{formatPrice(Number(order.total), order.currency)}</span>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader className="flex items-center justify-between">
          <p className="font-semibold text-ink-900">Payment</p>
          {order.payments?.[0] && (
            <Badge variant={order.payments[0].status === "SUCCESS" ? "success" : "warning"}>
              {order.payments[0].provider.replace("_", " ")} · {order.payments[0].status}
            </Badge>
          )}
        </CardHeader>
        <CardBody className="space-y-3 text-sm">
          {order.payments?.[0]?.provider !== "BANK_TRANSFER" ? (
            <p className="text-neutral-500">Paid through an online method — no receipt is needed.</p>
          ) : order.receiptUrl ? (
            <>
              <p className="text-neutral-500">
                Receipt uploaded {order.receiptUploadedAt ? new Date(order.receiptUploadedAt).toLocaleString("en-NG") : ""}. Check it
                against your bank account for {formatPrice(Number(order.total), order.currency)}.
              </p>
              <a href={order.receiptUrl} target="_blank" rel="noreferrer noopener" className="relative block h-80 w-full max-w-md overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50">
                <Image src={order.receiptUrl} alt="Customer payment receipt" fill sizes="448px" className="object-contain" />
              </a>
              {order.status === "PENDING" && (
                <div className="space-y-3">
                  <Button onClick={confirmPayment} isLoading={paymentBusy}>
                    Confirm payment received
                  </Button>
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="min-w-0 flex-1 sm:max-w-sm">
                      <Input label="Or reject it (reason shown to customer)" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="e.g. Amount doesn't match" />
                    </div>
                    <Button variant="outline" onClick={rejectReceipt} isLoading={paymentBusy}>
                      Reject receipt
                    </Button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <p className="text-neutral-500">
                {order.status === "PENDING" ? "Waiting for the customer to upload their transfer receipt." : "No receipt was uploaded."}
              </p>
              {order.receiptRejectedNote && <p className="text-xs text-error">Last receipt rejected: {order.receiptRejectedNote}</p>}
              {order.status === "PENDING" && (
                <Button variant="outline" onClick={confirmPayment} isLoading={paymentBusy}>
                  Mark as paid without a receipt
                </Button>
              )}
            </>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <p className="font-semibold text-ink-900">Update status</p>
        </CardHeader>
        <CardBody className="flex flex-wrap items-end gap-3">
          <Select
            label="Status"
            value={nextStatus}
            onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
            className="max-w-xs"
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          <div className="min-w-0 flex-1 sm:max-w-sm">
            <Input label="Note for the customer (optional)" value={statusNote} onChange={(e) => setStatusNote(e.target.value)} placeholder="e.g. Left Port Harcourt hub, arriving tomorrow" maxLength={500} />
          </div>
          <Button onClick={handleUpdateStatus} isLoading={isUpdating}>
            Update status
          </Button>
        </CardBody>
      </Card>

      <Card>
        <CardHeader className="flex items-center justify-between">
          <p className="font-semibold text-ink-900">Shipment</p>
          {order.shipbubbleOrderId && <Badge variant="success">Booked</Badge>}
        </CardHeader>
        <CardBody className="space-y-4 text-sm">
          {bookingError && <Alert variant="error">{bookingError}</Alert>}

          {order.courierName ? (
            <div className="flex justify-between">
              <span className="text-neutral-500">Courier chosen by customer</span>
              <span className="text-ink-900">{order.courierName}</span>
            </div>
          ) : (
            <p className="text-neutral-500">
              No courier was selected — this order used the flat-rate shipping fallback, so book
              delivery manually and record the tracking details below.
            </p>
          )}

          {order.shipbubbleOrderId ? (
            <>
              <div className="flex justify-between">
                <span className="text-neutral-500">Shipbubble order</span>
                <span className="text-ink-900">{order.shipbubbleOrderId}</span>
              </div>
              {order.shipmentStatus && (
                <div className="flex justify-between">
                  <span className="text-neutral-500">Shipment status</span>
                  <span className="text-ink-900">{order.shipmentStatus}</span>
                </div>
              )}
              {order.trackingUrl && (
                <a
                  href={order.trackingUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-block font-medium text-brand-600 hover:underline"
                >
                  Open tracking page
                </a>
              )}
            </>
          ) : (
            order.courierName && (
              <div className="space-y-2">
                <p className="text-neutral-500">
                  Booking hands the parcel to {order.courierName} and debits your Shipbubble wallet
                  by the delivery fee already charged to the customer.
                </p>
                <Button
                  onClick={handleBookShipment}
                  isLoading={isBooking}
                  disabled={order.status !== "PAID" && order.status !== "PROCESSING"}
                >
                  Book shipment
                </Button>
                {order.status !== "PAID" && order.status !== "PROCESSING" && (
                  <p className="text-xs text-neutral-500">
                    Available once the order is paid.
                  </p>
                )}
              </div>
            )
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <p className="font-semibold text-ink-900">Delivery tracking</p>
        </CardHeader>
        <CardBody className="space-y-4">
          {trackingError && <Alert variant="error">{trackingError}</Alert>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Tracking number"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
            />
            <Input label="Carrier" value={carrier} onChange={(e) => setCarrier(e.target.value)} />
          </div>
          {order.shippedAt && (
            <p className="text-sm text-neutral-500">
              Shipped {new Date(order.shippedAt).toLocaleString("en-NG")}
            </p>
          )}
          <Button onClick={handleUpdateTracking} isLoading={isUpdatingTracking}>
            Save tracking info
          </Button>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <p className="font-semibold text-ink-900">Status history</p>
        </CardHeader>
        <CardBody className="divide-y divide-neutral-200 p-0">
          {order.statusHistory.map((entry) => (
            <div key={entry.id} className="flex justify-between p-4 text-sm">
              <span className="text-ink-900">
                {entry.status}
                {entry.note && <span className="block text-xs text-neutral-500">{entry.note}</span>}
              </span>
              <span className="text-neutral-500">
                {new Date(entry.createdAt).toLocaleString("en-NG")}
              </span>
            </div>
          ))}
        </CardBody>
      </Card>
    </div>
  );
}
