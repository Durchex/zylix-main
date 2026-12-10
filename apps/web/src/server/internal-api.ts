import "server-only";
import { NextRequest } from "next/server";

type RouteHandler = (
  req: NextRequest,
  ctx: { params: Promise<Record<string, string>> },
) => Promise<Response>;

interface ResolvedRoute {
  handler: RouteHandler;
  params: Record<string, string>;
}

/** Maps an API path (without /api/v1) to the route handler that serves it. */
async function resolveRoute(pathname: string): Promise<ResolvedRoute | null> {
  const segments = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const [a, b] = segments;

  if (segments.length === 1 && a === "categories") {
    return { handler: (await import("@/app/api/v1/categories/route")).GET as RouteHandler, params: {} };
  }
  if (a === "products") {
    if (segments.length === 1) {
      return { handler: (await import("@/app/api/v1/products/route")).GET as RouteHandler, params: {} };
    }
    if (segments.length === 2 && b === "brands") {
      return { handler: (await import("@/app/api/v1/products/brands/route")).GET as RouteHandler, params: {} };
    }
    if (segments.length === 2) {
      return {
        handler: (await import("@/app/api/v1/products/[slug]/route")).GET as RouteHandler,
        params: { slug: b },
      };
    }
  }
  if (segments.length === 1 && a === "flash-sales") {
    return { handler: (await import("@/app/api/v1/flash-sales/route")).GET as RouteHandler, params: {} };
  }
  if (segments.length === 1 && a === "offers") {
    return { handler: (await import("@/app/api/v1/offers/route")).GET as RouteHandler, params: {} };
  }
  if (segments.length === 3 && a === "offers" && b === "product") {
    return {
      handler: (await import("@/app/api/v1/offers/product/[slug]/route")).GET as RouteHandler,
      params: { slug: segments[2] },
    };
  }
  if (a === "blog") {
    if (segments.length === 1) {
      return { handler: (await import("@/app/api/v1/blog/route")).GET as RouteHandler, params: {} };
    }
    if (segments.length === 2) {
      return {
        handler: (await import("@/app/api/v1/blog/[slug]/route")).GET as RouteHandler,
        params: { slug: b },
      };
    }
  }
  if (a === "orders" && segments.length === 2) {
    return {
      handler: (await import("@/app/api/v1/orders/[orderId]/route")).GET as RouteHandler,
      params: { orderId: b },
    };
  }
  return null;
}

/**
 * Runs one public GET request against the API's route handlers inside this
 * very process — no network, no second function instance, and the database
 * connection is shared with every other call made during the same page build.
 *
 * `path` is the API path with its query string, e.g. "/products?pageSize=12".
 * Returns null when no handler is mapped for it, so the caller can fall back to
 * an ordinary HTTP request.
 *
 * This lives under src/server (type-checked with the API) and is reached from
 * the storefront code through a type-only stub; see tsconfig.frontend.json.
 */
export async function callInternalApi(path: string): Promise<Response | null> {
  const url = new URL(`/api/v1${path}`, "http://internal.local");
  const route = await resolveRoute(url.pathname.replace(/^\/api\/v1/, ""));
  if (!route) return null;
  const req = new NextRequest(url, { method: "GET" });
  return route.handler(req, { params: Promise.resolve(route.params) });
}
