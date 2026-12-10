"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Container } from "@/components/ui/Container";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { apiRequest, ApiRequestError } from "@/lib/api-client";

const trackingFormSchema = z.object({
  orderNumber: z.string().trim().min(1, "Order number is required"),
  email: z.string().trim().email("Enter a valid email address"),
});

type TrackingFormValues = z.infer<typeof trackingFormSchema>;

interface OrderStatusResult {
  orderNumber: string;
  status: string;
  placedAt: string;
  trackingNumber: string | null;
  carrier: string | null;
  shippedAt: string | null;
  estimatedDelivery: string | null;
  history: Array<{ status: string; note: string | null; createdAt: string }>;
}

const STAGES = ["PENDING", "PAID", "PROCESSING", "SHIPPED", "DELIVERED"] as const;
const STAGE_LABEL: Record<string, string> = {
  PENDING: "Order placed — awaiting payment",
  PAID: "Payment confirmed",
  PROCESSING: "Being prepared",
  SHIPPED: "On its way",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
};

function OrderStages({ status }: { status: string }) {
  if (status === "CANCELLED" || status === "REFUNDED") {
    return <p className="mt-4 rounded-xl bg-neutral-50 p-3 text-sm font-medium text-ink-900">{STAGE_LABEL[status]}</p>;
  }
  const at = STAGES.indexOf(status as (typeof STAGES)[number]);
  return (
    <div className="mt-5 grid grid-cols-5 gap-1 text-center">
      {STAGES.map((st, i) => (
        <div key={st}>
          <div className={`mx-auto h-2 w-full rounded-full ${i <= at ? "bg-brand-600" : "bg-neutral-200"}`} />
          <p className={`mt-1 text-[10px] leading-tight sm:text-xs ${i <= at ? "font-semibold text-ink-900" : "text-neutral-400"}`}>
            {["Placed", "Paid", "Preparing", "Shipped", "Delivered"][i]}
          </p>
        </div>
      ))}
    </div>
  );
}

export default function OrderTrackingPage() {
  const [result, setResult] = useState<OrderStatusResult | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<TrackingFormValues>({ resolver: zodResolver(trackingFormSchema) });

  // Links in our emails arrive as /support/order-tracking?order=ZLX-XXXX.
  useEffect(() => {
    const order = new URLSearchParams(window.location.search).get("order");
    if (order) setValue("orderNumber", order);
  }, [setValue]);

  async function onSubmit(values: TrackingFormValues) {
    setSubmitError(null);
    setResult(null);
    try {
      const data = await apiRequest<{ order: OrderStatusResult }>(
        `/orders/track?orderNumber=${encodeURIComponent(values.orderNumber)}&email=${encodeURIComponent(values.email)}`,
      );
      setResult(data.order);
    } catch (err) {
      setSubmitError(
        err instanceof ApiRequestError
          ? err.message
          : "We couldn't find an order matching those details.",
      );
    }
  }

  return (
    <Container className="max-w-lg py-12">
      <h1 className="text-3xl font-bold tracking-tight text-ink-900">Track Your Order</h1>
      <p className="mt-2 text-neutral-600">
        Enter your order number and the email used at checkout.
      </p>

      <form className="mt-8 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        {submitError && <Alert variant="error">{submitError}</Alert>}
        <Input
          label="Order number"
          placeholder="ZLX-10234"
          error={errors.orderNumber?.message}
          {...register("orderNumber")}
        />
        <Input
          label="Email address"
          type="email"
          error={errors.email?.message}
          {...register("email")}
        />
        <Button type="submit" className="w-full" isLoading={isSubmitting}>
          Track order
        </Button>
      </form>

      {result && (
        <div className="mt-8 rounded-2xl border border-neutral-200 p-5">
          <div className="flex items-center justify-between">
            <p className="font-semibold text-ink-900">{result.orderNumber}</p>
            <Badge variant="brand">{result.status}</Badge>
          </div>
          <p className="mt-2 text-sm text-neutral-500">
            Placed {new Date(result.placedAt).toLocaleDateString("en-NG")}
          </p>
          {result.trackingNumber && (
            <p className="mt-1 text-sm text-neutral-500">
              Tracking: {result.trackingNumber}
              {result.carrier && ` via ${result.carrier}`}
            </p>
          )}
          {result.shippedAt && (
            <p className="mt-1 text-sm text-neutral-500">
              Shipped {new Date(result.shippedAt).toLocaleDateString("en-NG")}
            </p>
          )}
          <OrderStages status={result.status} />
          {result.history?.length > 0 && (
            <ol className="mt-5 space-y-3 border-t border-neutral-200 pt-4">
              {[...result.history].reverse().map((h, i) => (
                <li key={i} className="text-sm">
                  <p className="font-medium text-ink-900">{STAGE_LABEL[h.status] ?? h.status}</p>
                  {h.note && <p className="text-neutral-600">{h.note}</p>}
                  <p className="text-xs text-neutral-500">{new Date(h.createdAt).toLocaleString("en-NG")}</p>
                </li>
              ))}
            </ol>
          )}
          {result.estimatedDelivery && (
            <p className="mt-1 text-sm text-neutral-500">
              Estimated delivery {new Date(result.estimatedDelivery).toLocaleDateString("en-NG")}
            </p>
          )}
        </div>
      )}
    </Container>
  );
}
