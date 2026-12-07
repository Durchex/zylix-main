import { apiRequest } from "@/lib/api-client";

/**
 * Remembers the answer to a public, read-only API call for a few minutes.
 *
 * The header and the filter sidebar both ask for the category and brand lists,
 * and they re-mount on every page, so without this a shopper browsing ten
 * pages would trigger ten identical requests (each a serverless invocation).
 * Concurrent callers share one in-flight request, and a failed request is
 * forgotten so the next caller retries it.
 */
const cache = new Map<string, { at: number; promise: Promise<unknown> }>();

export function memoApiRequest<T>(path: string, ttlMs = 5 * 60 * 1000): Promise<T> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < ttlMs) return hit.promise as Promise<T>;

  const promise = apiRequest<T>(path);
  cache.set(path, { at: Date.now(), promise });
  promise.catch(() => {
    if (cache.get(path)?.promise === promise) cache.delete(path);
  });
  return promise;
}
