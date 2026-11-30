"use client";

import { useEffect, useLayoutEffect } from "react";
import { useCartStore } from "@/store/cart.store";
import { useWishlistStore } from "@/store/wishlist.store";
import { useCompareStore } from "@/store/compare.store";
import { useRecentlyViewedStore } from "@/store/recentlyViewed.store";

// useLayoutEffect on the client, a harmless no-op effect while rendering on the server.
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Loads the cart, wishlist, compare list and recently-viewed items from the
 * browser's storage — but only after the page has hydrated.
 *
 * These stores are saved in localStorage, which the server can't see, so the
 * server always renders them empty. If the browser loaded the saved data
 * during its very first render, a returning shopper with items in their cart
 * would get a page that disagrees with the server's HTML, and React reports a
 * hydration error. The stores are therefore created with `skipHydration` and
 * restored here instead.
 *
 * It's a layout effect on purpose: those run before any page's own effects and
 * before the browser paints, so code like the checkout price check still sees
 * the real cart, and the shopper never sees an "empty cart" flash.
 */
export function StoreHydrator() {
  useIsomorphicLayoutEffect(() => {
    void useCartStore.persist.rehydrate();
    void useWishlistStore.persist.rehydrate();
    void useCompareStore.persist.rehydrate();
    void useRecentlyViewedStore.persist.rehydrate();
  }, []);

  return null;
}
