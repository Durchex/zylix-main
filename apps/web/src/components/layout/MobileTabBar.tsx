"use client";

import Link from "@/components/ui/AppLink";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useCartStore } from "@/store/cart.store";
import { useAuthStore } from "@/store/auth.store";
import { useCartDrawer } from "@/components/cart/CartDrawerProvider";
import { cn } from "@/lib/utils";

/**
 * Bottom tab bar for phones — the primary navigation on marketplace apps.
 * Hidden from `md` up (the full header takes over) and on the admin
 * dashboard and checkout, which have their own chrome and need the space.
 */
export function MobileTabBar() {
  const pathname = usePathname();
  const cartCount = useCartStore((s) => s.totalQuantity());
  const user = useAuthStore((s) => s.user);
  const openCart = useCartDrawer();

  if (pathname.startsWith("/admin") || pathname.startsWith("/checkout")) return null;

  const accountHref = user ? (user.role === "ADMIN" ? "/admin" : "/account") : "/auth/login";

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(15,23,42,0.06)] md:hidden dark:border-surface-800 dark:bg-surface-950"
    >
      <ul className="grid grid-cols-4">
        <TabLink href="/" label="Home" active={pathname === "/"} icon={<path d="M3.5 9.5L10 4l6.5 5.5V16a1 1 0 01-1 1h-3.5v-4.5h-4V17H4.5a1 1 0 01-1-1z" />} />
        <TabLink
          href="/shop"
          label="Categories"
          active={pathname.startsWith("/shop")}
          icon={<path d="M3.5 3.5h5v5h-5zM11.5 3.5h5v5h-5zM3.5 11.5h5v5h-5zM11.5 11.5h5v5h-5z" />}
        />
        <li>
          <button
            type="button"
            onClick={openCart}
            aria-label={`Cart, ${cartCount} item${cartCount === 1 ? "" : "s"}`}
            className="relative flex h-14 w-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-neutral-600 dark:text-neutral-400"
          >
            <span className="relative">
              <Icon>
                <path d="M3 4h2l1.6 9.6a1.5 1.5 0 001.5 1.4h6.4a1.5 1.5 0 001.5-1.3L17 7H5.5" />
                <circle cx="8" cy="17" r="1" />
                <circle cx="14.5" cy="17" r="1" />
              </Icon>
              {cartCount > 0 && (
                <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-cta-500 px-1 text-[10px] font-semibold text-white">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </span>
            Cart
          </button>
        </li>
        <TabLink
          href={accountHref}
          label={user ? "Account" : "Log in"}
          active={pathname.startsWith("/account") || pathname.startsWith("/auth")}
          icon={
            <>
              <circle cx="10" cy="6.5" r="3" />
              <path d="M3.5 17a6.5 6.5 0 0113 0" />
            </>
          }
        />
      </ul>
    </nav>
  );
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

function TabLink({ href, label, icon, active }: { href: string; label: string; icon: ReactNode; active: boolean }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
          active ? "text-brand-600 dark:text-accent-400" : "text-neutral-600 dark:text-neutral-400",
        )}
      >
        <Icon>{icon}</Icon>
        {label}
      </Link>
    </li>
  );
}
