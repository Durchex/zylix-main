"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useCartStore } from "@/store/cart.store";
import { useAuthStore } from "@/store/auth.store";
import type { CartLineItem } from "@/types/cart";

const VISITOR_KEY = "zylix-vid";
const FLUSH_MS = 8000;
const SKIP = /^\/(admin|api|auth|checkout)(\/|$)/;

type Ev = { type: "PAGE_VIEW" | "PRODUCT_VIEW" | "ADD_TO_CART"; path?: string; productId?: string; referrer?: string };

function visitorId(): string | null {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = (crypto.randomUUID?.() ?? `${Date.now()}${Math.random().toString(16).slice(2)}`).replace(/-/g, "");
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return null; // storage blocked: skip analytics rather than invent a new visitor every page
  }
}

function externalReferrer(): string | undefined {
  try {
    if (!document.referrer) return undefined;
    const host = new URL(document.referrer).hostname.replace(/^www\./, "");
    return host && host !== location.hostname.replace(/^www\./, "") ? host : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Sends anonymous usage data to /api/v1/analytics/collect: page views,
 * product views, add-to-carts and the current cart contents (so abandoned
 * carts can be followed up). Everything is queued and sent as ONE request every
 * few seconds — and once when the tab is hidden — rather than one request per
 * click, so tracking adds roughly one request per visit.
 */
export function AnalyticsTracker() {
  const pathname = usePathname();
  const queue = useRef<Ev[]>([]);
  const cartDirty = useRef(false);
  const timer = useRef<number | null>(null);
  const firstView = useRef(true);

  function flush(useBeacon = false) {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    const id = visitorId();
    if (!id || (queue.current.length === 0 && !cartDirty.current)) return;

    const events = queue.current.splice(0, 25);
    const body: Record<string, unknown> = { visitorId: id, events };
    if (cartDirty.current) {
      cartDirty.current = false;
      body.cart = {
        items: useCartStore.getState().items.map((i: CartLineItem) => ({
          productId: i.productId,
          name: i.name.slice(0, 200),
          quantity: i.quantity,
          unitPrice: i.unitPrice,
        })),
      };
    }
    const token = useAuthStore.getState().accessToken;
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    // keepalive lets the request finish while the page is being left.
    fetch("/api/v1/analytics/collect", { method: "POST", headers, body: JSON.stringify(body), keepalive: true }).catch(() => {});
    void useBeacon;
  }

  function schedule() {
    if (!timer.current) timer.current = window.setTimeout(() => flush(), FLUSH_MS);
  }

  // Page / product views.
  useEffect(() => {
    if (!pathname || SKIP.test(pathname)) return;
    const referrer = firstView.current ? externalReferrer() : undefined;
    firstView.current = false;
    queue.current.push({ type: "PAGE_VIEW", path: pathname.slice(0, 300), referrer });
    if (/^\/products\/[^/]+$/.test(pathname)) queue.current.push({ type: "PRODUCT_VIEW", path: pathname });
    schedule();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Cart changes: add-to-cart events + a fresh snapshot.
  useEffect(() => {
    const key = (i: CartLineItem) => `${i.productId}:${i.variantId ?? ""}`;
    // Baseline = the cart as restored from storage (StoreHydrator ran just before this effect),
    // so only changes the shopper makes from here on count as add-to-carts.
    let prev = new Map<string, number>(useCartStore.getState().items.map((i) => [key(i), i.quantity]));
    return useCartStore.subscribe((state) => {
      const next = new Map(state.items.map((i) => [key(i), i.quantity]));
      for (const item of state.items) {
        if ((next.get(key(item)) ?? 0) > (prev.get(key(item)) ?? 0)) {
          queue.current.push({ type: "ADD_TO_CART", productId: item.productId, path: `/products/${item.slug}` });
        }
      }
      cartDirty.current = true;
      schedule();
      prev = next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && flush(true);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
