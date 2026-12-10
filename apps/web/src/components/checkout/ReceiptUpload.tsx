"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { ApiRequestError, uploadFile } from "@/lib/api-client";

/** Customer attaches a screenshot/photo of their transfer receipt to a bank-transfer order. */
export function ReceiptUpload({
  orderId,
  initialUrl,
  initialRejected,
}: {
  orderId: string;
  initialUrl: string | null;
  initialRejected: string | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState<string | null>(initialUrl);
  const [rejected, setRejected] = useState<string | null>(initialRejected);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const res = await uploadFile(`/orders/${orderId}/receipt`, file);
      setUrl((res as unknown as { receiptUrl: string }).receiptUrl ?? null);
      setRejected(null);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Upload failed. Please try again.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="w-full rounded-2xl border border-neutral-200 bg-white p-5 text-left dark:border-surface-800 dark:bg-surface-900">
      <p className="text-sm font-semibold text-ink-900 dark:text-neutral-100">
        {url ? "Receipt received" : "Upload your payment receipt"}
      </p>
      <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
        {url
          ? "Thanks — we'll check it and confirm your order. You can upload a clearer one if needed."
          : "After you've sent the money, upload a screenshot or photo of the receipt so we can confirm your order."}
      </p>
      {rejected && !url && <Alert variant="error" className="mt-3">Your last receipt was not accepted: {rejected}. Please upload it again.</Alert>}
      {error && <Alert variant="error" className="mt-3">{error}</Alert>}
      {url && (
        <a href={url} target="_blank" rel="noreferrer noopener" className="relative mt-3 block h-40 w-full overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50 dark:border-surface-700">
          <Image src={url} alt="Uploaded payment receipt" fill sizes="480px" className="object-contain" />
        </a>
      )}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="hidden" onChange={onFile} aria-label="Receipt file" />
      <Button type="button" className="mt-3" variant={url ? "outline" : "primary"} isLoading={busy} onClick={() => input.current?.click()}>
        {url ? "Replace receipt" : "Choose receipt image"}
      </Button>
      <p className="mt-2 text-xs text-neutral-500">JPG, PNG or WebP, up to 5MB.</p>
    </div>
  );
}
