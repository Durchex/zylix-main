/**
 * Type-only description of ./internal-api for the storefront type-check.
 *
 * tsconfig.frontend.json maps "@/server/internal-api" to this file so that
 * checking the pages doesn't also pull the whole API (every route handler and
 * Mongoose model) into the same program, which is what made the combined
 * check run out of memory. The server config checks the real implementation.
 */
export declare function callInternalApi(path: string): Promise<Response | null>;
