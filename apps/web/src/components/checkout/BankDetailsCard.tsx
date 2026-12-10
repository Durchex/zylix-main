"use client";

import { useState } from "react";
import { formatPrice } from "@/lib/utils";

export interface BankDetails {
  bankName: string;
  accountName: string | null;
  accountNumber: string;
  instructions: string | null;
}

/** Where to send the money for a bank-transfer order. */
export function BankDetailsCard({
  bank,
  amount,
  currency = "NGN",
  reference,
}: {
  bank: BankDetails;
  amount?: number;
  currency?: string;
  reference?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(bank.accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable — the number is still on screen */
    }
  }

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-5 text-left dark:border-surface-800 dark:bg-surface-900">
      <p className="text-sm font-semibold text-ink-900 dark:text-neutral-100">
        {amount !== undefined ? `Transfer ${formatPrice(amount, currency)} to` : "Pay by bank transfer to"}
      </p>
      <dl className="mt-3 space-y-2 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-neutral-500 dark:text-neutral-400">Bank</dt>
          <dd className="font-medium text-ink-900 dark:text-neutral-100">{bank.bankName}</dd>
        </div>
        {bank.accountName && (
          <div className="flex justify-between gap-4">
            <dt className="text-neutral-500 dark:text-neutral-400">Account name</dt>
            <dd className="font-medium text-ink-900 dark:text-neutral-100">{bank.accountName}</dd>
          </div>
        )}
        <div className="flex items-center justify-between gap-4">
          <dt className="text-neutral-500 dark:text-neutral-400">Account number</dt>
          <dd className="flex items-center gap-2">
            <span className="font-mono font-semibold tracking-wide text-ink-900 dark:text-neutral-100">{bank.accountNumber}</span>
            <button type="button" onClick={copy} className="rounded-md border border-neutral-300 px-2 py-0.5 text-xs font-semibold text-brand-600 dark:border-surface-700">
              {copied ? "Copied" : "Copy"}
            </button>
          </dd>
        </div>
        {reference && (
          <div className="flex justify-between gap-4 border-t border-neutral-200 pt-2 dark:border-surface-800">
            <dt className="text-neutral-500 dark:text-neutral-400">Reference</dt>
            <dd className="font-medium text-ink-900 dark:text-neutral-100">{reference}</dd>
          </div>
        )}
      </dl>
      {bank.instructions && <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-400">{bank.instructions}</p>}
    </div>
  );
}
