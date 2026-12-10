import Link from "@/components/ui/AppLink";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { serverApiFetch } from "@/lib/server-api";
import { BankDetailsCard } from "@/components/checkout/BankDetailsCard";
import { ReceiptUpload } from "@/components/checkout/ReceiptUpload";

export const metadata: Metadata = {
  title: "Order Confirmed",
  robots: { index: false },
};

interface ConfirmationPageProps {
  params: Promise<{ orderId: string }>;
}

interface OrderConfirmation {
  orderNumber: string;
  total: string;
  currency: string;
  status: string;
  paymentProvider: string | null;
  bankTransfer: {
    bankName: string;
    accountName: string | null;
    accountNumber: string;
    instructions: string | null;
  } | null;
  receiptUrl: string | null;
  receiptRejectedNote: string | null;
}

export default async function CheckoutConfirmationPage({ params }: ConfirmationPageProps) {
  const { orderId } = await params;
  const fetched = await serverApiFetch<{ order: OrderConfirmation }>(`/orders/${encodeURIComponent(orderId)}`, {
    revalidate: 0,
  });

  // A customer who has just paid must never be told their order "doesn't
  // exist" because of a momentary outage: only a real 404 is "not found".
  if (fetched.status === "error") throw new Error("Order API unavailable");
  if (fetched.status === "not_found" || !fetched.data.order) {
    notFound();
  }
  const result = fetched.data;

  const isPaid = result.order.status === "PAID";

  return (
    <Container className="flex min-h-[60vh] max-w-lg flex-col items-center justify-center py-16 text-center">
      <div
        className={`flex h-16 w-16 items-center justify-center rounded-full ${isPaid ? "bg-success-subtle" : "bg-warning-subtle"}`}
      >
        {isPaid ? (
          <svg viewBox="0 0 24 24" className="h-8 w-8 text-success" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-8 w-8 text-warning" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v4l2.5 2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </div>
      <h1 className="mt-6 text-2xl font-bold tracking-tight text-ink-900 dark:text-neutral-50">
        {isPaid ? "Order Confirmed" : "Order Received — Payment Pending"}
      </h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">
        {isPaid ? (
          <>
            Order <span className="font-medium text-ink-900 dark:text-neutral-100">{result.order.orderNumber}</span> has
            been placed and paid. We&rsquo;ll email you as it ships.
          </>
        ) : (
          <>
            Order <span className="font-medium text-ink-900 dark:text-neutral-100">{result.order.orderNumber}</span> has
            been created.{" "}
            {result.order.bankTransfer
              ? "Transfer the total to the account below, then upload your receipt and we'll confirm it within 1 business day."
              : "If you were redirected here after paying, your payment is still being confirmed — check back shortly."}
          </>
        )}
      </p>
      {result.order.bankTransfer && (
        <div className="mt-8 w-full space-y-4">
          <BankDetailsCard
            bank={result.order.bankTransfer}
            amount={Number(result.order.total)}
            currency={result.order.currency}
            reference={result.order.orderNumber}
          />
          <ReceiptUpload orderId={orderId} initialUrl={result.order.receiptUrl} initialRejected={result.order.receiptRejectedNote} />
        </div>
      )}

      <div className="mt-8 flex gap-3">
        <Link href="/support/order-tracking">
          <Button variant="outline">Track order</Button>
        </Link>
        <Link href="/shop">
          <Button>Continue shopping</Button>
        </Link>
      </div>
    </Container>
  );
}
