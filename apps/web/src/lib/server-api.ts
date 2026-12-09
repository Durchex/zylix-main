import "server-only";
import { unstable_cache } from "next/cache";
import { callInternalApi } from "@/server/internal-api";

/**
 * Server Components read catalog data through the same route handlers the
 * public API uses (src/app/api/v1/**), but they call them IN-PROCESS.
 *
 * They used to reach them over HTTP, by requesting this deployment's own
 * public URL. On a serverless host that is expensive in a way that is easy to
 * miss: one home-page build made ~25 requests to itself, each answered by its
 * own freshly started function instance, each opening its own database
 * connection (2–3 s when cold) and each billed — while the page's own function
 * sat waiting for them. Calling the handlers directly means one instance, one
 * shared database connection and one billed function.
 *
 * Results are cached with Next's data cache (`revalidate` + `tags`), exactly as
 * the old fetch() calls were. Any path without a mapped handler falls back to the
 * old HTTP request, so nothing can break by being unmapped.
 */

interface ServerFetchOptions {
  revalidate?: number | false;
  tags?: string[];
}

/** Carries the HTTP status of a non-OK answer so the cache layer doesn't store it. */
class ApiStatusError extends Error {
  constructor(public readonly status: number) {
    super(`API answered ${status}`);
    this.name = "ApiStatusError";
  }
}

function resolveBaseUrl(): string {
  if (process.env.APP_URL) return process.env.APP_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

/** One uncached read. Throws ApiStatusError for any non-2xx answer. */
async function loadOnce(path: string): Promise<unknown> {
  const direct = await callInternalApi(path);
  if (direct) {
    if (!direct.ok) throw new ApiStatusError(direct.status);
    return direct.json();
  }

  // Unmapped path: ask the API over HTTP, as before.
  const res = await fetch(`${resolveBaseUrl()}/api/v1${path}`, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new ApiStatusError(res.status);
  return res.json();
}

/** Gives up after `ms` so a hung database can't hold the page's function open. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(Object.assign(new Error("Timed out"), { name: "TimeoutError" })), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

/** Reads through Next's data cache unless caching is switched off (revalidate: 0). */
function load(path: string, options: ServerFetchOptions): Promise<unknown> {
  const revalidate = options.revalidate ?? 120;
  if (revalidate === 0) return loadOnce(path);

  // Errors thrown inside the callback are not cached, so an outage can't get
  // saved as the answer.
  return unstable_cache(() => loadOnce(path), ["server-api", path], {
    revalidate,
    tags: options.tags,
  })();
}

export type ServerApiResult<T> =
  /** The API answered with data. */
  | { status: "ok"; data: T }
  /** The API answered 404 (or another 4xx): the thing genuinely isn't there. */
  | { status: "not_found" }
  /** The API couldn't be reached or answered 5xx even after retrying. */
  | { status: "error" };

function statusOf(err: unknown): number | null {
  const status = (err as { status?: unknown } | null)?.status;
  return typeof status === "number" ? status : null;
}

function isTimeout(err: unknown): boolean {
  return err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
}

/**
 * Like {@link serverApiRequest}, but tells "this doesn't exist" apart from
 * "the API had a hiccup".
 *
 * Detail pages (a product, a blog post) must use this one. With the plain
 * helper both cases come back as `null`, so a few seconds of database trouble
 * made every product page render the 404 page, and — because those pages are
 * cached — shoppers kept seeing it after the API had recovered. A real 404
 * should show "not found"; an outage should surface as an error (which is
 * never cached) and be retried by the shopper.
 */
export async function serverApiFetch<T>(
  path: string,
  options: ServerFetchOptions = {},
): Promise<ServerApiResult<T>> {
  const attempts = 2;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const data = await withTimeout(load(path, options), 8000);
      return { status: "ok", data: data as T };
    } catch (err) {
      const status = statusOf(err);
      if (status === 404) return { status: "not_found" };
      console.warn("[serverApiFetch] failed", {
        path,
        status,
        error: err instanceof Error ? err.message : String(err),
        attempt,
      });
      // 4xx answers are final. A timeout means the database is slow or
      // unreachable; waiting again would only double the billed time.
      if ((status !== null && status < 500) || isTimeout(err)) return { status: "error" };
    }
    if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
  }
  return { status: "error" };
}

/**
 * Server Component / Route Handler fetch helper for public, unauthenticated
 * catalog data. Returns the data, or `null` on any failure so the caller can
 * render its empty state instead of crashing the page.
 */
export async function serverApiRequest<T>(
  path: string,
  options: ServerFetchOptions = {},
): Promise<T | null> {
  const result = await serverApiFetch<T>(path, options);
  return result.status === "ok" ? result.data : null;
}
