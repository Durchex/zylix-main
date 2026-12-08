import "server-only";

/**
 * The API used to be a separate Express service reached over the network at
 * API_URL; it's now implemented as route handlers in this same Next.js app
 * (src/app/api/v1/**). Server Components still reach it over HTTP rather
 * than importing the service layer directly — Vercel serverless functions
 * can call their own deployment's public URL, and doing it this way keeps
 * every existing page's call site (`serverApiRequest("/products?...")`)
 * unchanged.
 *
 * Resolution order: APP_URL (explicit, what's set in Vercel/local .env) →
 * VERCEL_URL (Vercel sets this automatically per-deployment, without a
 * protocol) → localhost for `next dev`.
 */
function resolveBaseUrl(): string {
  if (process.env.APP_URL) return process.env.APP_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

interface ServerFetchOptions {
  revalidate?: number | false;
  tags?: string[];
}

export type ServerApiResult<T> =
  /** The API answered with data. */
  | { status: "ok"; data: T }
  /** The API answered 404 (or another 4xx): the thing genuinely isn't there. */
  | { status: "not_found" }
  /** The API couldn't be reached or answered 5xx even after retrying. */
  | { status: "error" };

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
  const url = `${resolveBaseUrl()}/api/v1${path}`;
  const attempts = 2;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const res = await fetch(url, {
        next: { revalidate: options.revalidate ?? 120, tags: options.tags },
        signal: AbortSignal.timeout(5000),
      });

      if (res.ok) return { status: "ok", data: (await res.json()) as T };
      if (res.status === 404) return { status: "not_found" };

      console.warn("[serverApiFetch] non-ok response", { url, status: res.status, attempt });
      // 401/403 and other 4xx are final answers, not outages. A 403 here is
      // the platform's bot challenge, which a retry won't clear either.
      if (res.status < 500) return { status: "error" };
    } catch (err) {
      console.warn("[serverApiFetch] fetch failed", { url, error: err instanceof Error ? err.message : String(err), attempt });
      if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) return { status: "error" };
    }
    if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
  }
  return { status: "error" };
}

/**
 * Server Component / Route Handler fetch helper — talks to this app's own
 * /api/v1 route handlers for public, unauthenticated catalog data so
 * listing/detail pages can be server-rendered for SEO and Core Web Vitals.
 */
export async function serverApiRequest<T>(
  path: string,
  options: ServerFetchOptions = {},
): Promise<T | null> {
  const url = `${resolveBaseUrl()}/api/v1${path}`;

  // A brief database or cold-start blip makes the API answer 5xx for a few
  // seconds. Rendering the empty state for that would blank a whole section
  // of the home page, so transient failures are retried a couple of times
  // before giving up. 4xx answers are final and not retried.
  const attempts = 2;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const res = await fetch(url, {
        next: { revalidate: options.revalidate ?? 120, tags: options.tags },
        // Without this, an unreachable API hangs this fetch indefinitely —
        // and since callers await it directly on the render path (no
        // Suspense boundary, see ProductRail), the whole page hangs with it,
        // which upstream platforms observe as a request timeout (502) rather
        // than the graceful empty-state this try/catch is meant to produce.
        signal: AbortSignal.timeout(5000),
      });

      if (res.ok) return (await res.json()) as T;

      console.warn("[serverApiRequest] non-ok response", { url, status: res.status, statusText: res.statusText, attempt });
      if (res.status < 500) return null;
    } catch (err) {
      // A temporarily unavailable catalog API should render the caller's empty
      // state instead of triggering Next.js's development error overlay.
      console.warn("[serverApiRequest] fetch failed", { url, error: err instanceof Error ? err.message : String(err), attempt });
      // A timeout means the API is slow or unreachable. Waiting for it a second
      // time would just double the time this render is billed, so give up.
      if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) return null;
    }
    if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
  }
  return null;
}
