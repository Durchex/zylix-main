import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { connectToDatabase, resetDatabaseConnection } from "@/server/db/connect";
import { toErrorResponse } from "./errors";

/**
 * Next.js passes dynamic segments as a promise in the second argument of a
 * route handler. Params are always strings here (Next's own typing), and
 * every route in this API uses at most a couple of them.
 */
export interface RouteContext {
  params: Promise<Record<string, string>>;
}

export type RouteHandler = (
  req: NextRequest,
  ctx: { params: Record<string, string> },
) => Promise<NextResponse | unknown>;

/**
 * The replacement for Express's asyncHandler + errorHandler + the app-level
 * database connection. Every route handler is wrapped in this, so it can
 * `throw new ApiError(...)` and return a plain object instead of touching
 * status codes and try/catch itself.
 *
 * The connect() call is per-request rather than at module load because a
 * Vercel lambda can be recycled between requests — the cached connection in
 * db/connect.ts makes the warm-instance case a no-op.
 */
/** Errors that mean "the database connection is bad", not "the request is bad". */
//
// MongoServerSelectionError is deliberately NOT here: it means the database
// couldn't be reached at all within the timeout, and trying again just makes
// the request wait that long a second time (billed function time) for the same
// result. Only fast failures of a stale connection are worth one more try.
const CONNECTION_ERROR_NAMES = new Set([
  "MongoNetworkError",
  "MongoNotConnectedError",
  "MongoTopologyClosedError",
  "MongoPoolClosedError",
]);

function isConnectionError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return CONNECTION_ERROR_NAMES.has(err.name) || /buffering timed out|client must be connected/i.test(err.message);
}

/**
 * Opt-in edge caching for public, identical-for-everyone GET responses
 * (catalog data). Vercel's CDN keeps the response for `sMaxAge` seconds and
 * can keep serving it for another `staleWhileRevalidate` seconds while it
 * fetches a fresh one in the background, so repeat requests are answered
 * without starting a serverless function or touching the database.
 */
export interface RouteCacheOptions {
  sMaxAge: number;
  staleWhileRevalidate?: number;
}

export function withRoute(
  handler: RouteHandler,
  options: { status?: number; cache?: RouteCacheOptions } = {},
) {
  async function attempt(req: NextRequest, ctx?: RouteContext): Promise<NextResponse> {
    await connectToDatabase();
    const params = ctx?.params ? await ctx.params : {};
    const result = await handler(req, { params });

    if (result instanceof NextResponse) return result;
    if (result === undefined || result === null) {
      return new NextResponse(null, { status: 204 });
    }

    const response = NextResponse.json(result, { status: options.status ?? 200 });
    // Only successful reads are cached; errors and writes never are.
    if (options.cache && req.method === "GET") {
      const swr = options.cache.staleWhileRevalidate ?? options.cache.sMaxAge * 5;
      response.headers.set(
        "Cache-Control",
        `public, max-age=0, s-maxage=${options.cache.sMaxAge}, stale-while-revalidate=${swr}`,
      );
    }
    return response;
  }

  return async (req: NextRequest, ctx?: RouteContext): Promise<NextResponse> => {
    try {
      return await attempt(req, ctx);
    } catch (err) {
      // A reading request that hit a dead connection is safe to repeat: open a
      // fresh connection and try once more, so a stale socket doesn't turn
      // into an error page for the shopper. Writes are never retried — a
      // second attempt could repeat a half-finished change.
      const isRead = req.method === "GET" || req.method === "HEAD";
      if (isRead && isConnectionError(err)) {
        console.warn(`[api] connection error on ${req.nextUrl.pathname}, reconnecting and retrying once`, {
          name: err instanceof Error ? err.name : undefined,
        });
        try {
          await resetDatabaseConnection();
          return await attempt(req, ctx);
        } catch (retryErr) {
          return toErrorResponse(retryErr, req.nextUrl.pathname);
        }
      }
      return toErrorResponse(err, req.nextUrl.pathname);
    }
  };
}

/** Parses a JSON body, turning an absent or malformed one into `{}`. */
export async function readJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return {};
  }
}

/** Query string as a plain object, for the pagination/filter parsers. */
export function readQuery(req: NextRequest): Record<string, string> {
  return Object.fromEntries(req.nextUrl.searchParams.entries());
}

/**
 * The caller's IP, used to key rate limits and to record where a refresh
 * token was issued. Behind Vercel's proxy the socket address is the edge's,
 * so x-forwarded-for's first entry is the real client.
 */
export function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}
