"use client";

import Link from "@/components/ui/AppLink";
import { usePathname } from "next/navigation";

const HIDDEN_ON = /^\/(admin|checkout|auth|request-product)(\/|$)/;

/**
 * Floating "can't find it?" shortcut, visible on every storefront page. It sits
 * above the mobile tab bar on phones and in the corner on larger screens.
 */
export function RequestProductButton() {
  const pathname = usePathname();
  if (HIDDEN_ON.test(pathname)) return null;

  return (
    <Link
      href="/request-product"
      aria-label="Request a product we don't stock"
      className="fixed bottom-[4.5rem] right-3 z-30 flex h-11 items-center gap-2 rounded-full bg-cta-500 px-4 text-sm font-bold text-white shadow-elevated transition hover:bg-cta-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 md:bottom-6 md:right-6 md:h-12 md:px-5"
    >
      <svg viewBox="0 0 20 20" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="9" cy="9" r="5.5" />
        <path d="M13.2 13.2L17 17M9 6.8v4.4M6.8 9h4.4" strokeLinecap="round" />
      </svg>
      <span className="hidden min-[400px]:inline">Request a product</span>
      <span className="min-[400px]:hidden">Request</span>
    </Link>
  );
}
