/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // This app's combined type surface (the storefront + admin frontend, plus
  // the ~70 API route handlers and Mongoose models added when the API moved
  // in-process) needs more memory to type-check in one pass than Vercel's
  // standard 8GB build machine has — the build was observed hitting the
  // machine's actual physical memory ceiling and getting SIGKILL'd by the
  // OS during "Running TypeScript...", not a V8 heap limit that raising
  // NODE_OPTIONS could work around. `npm run typecheck` (package.json) now
  // runs that check as two smaller scoped passes instead — each fits
  // comfortably under 8GB — and that's the real gate: run it locally, or
  // see .github/workflows/ci.yml, before merging. Skipping it here just
  // lets `next build` itself finish without redoing that same expensive
  // whole-project check a second, unscoped way.
  typescript: { ignoreBuildErrors: true },
  // Vercel does its own build tracing and ignores `output: "standalone"` —
  // left unset now that Vercel is the only deploy target. (It previously
  // also produced the apps/web/.next/standalone/ bundle apps/web/Dockerfile
  // copied into a self-hosted image; that path is gone along with Render.)
  images: {
    // Photos are resized by Cloudinary's CDN, not by Vercel's image optimizer
    // (which is metered and was exhausting the plan). See the loader for why.
    loader: "custom",
    loaderFile: "./src/lib/cloudinary-loader.ts",
  },
  // The API used to be a separate Express service, reached by rewriting
  // /api/* to its external URL (API_URL). It's now implemented directly as
  // route handlers under src/app/api/v1/**, in this same Next.js app, so
  // there's nothing left to proxy — keeping the rewrite would have shadowed
  // those routes (a request matching a dynamic API segment resolves after
  // rewrites run, so it would've been sent to a now-nonexistent external
  // API instead of the local handler).
  // Files in /public are served with `max-age=0` by default, which makes the
  // browser ask again for every logo on every single visit. They never change
  // (a new logo gets a new file name), so let browsers and the CDN keep them.
  async headers() {
    const longCache = [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" }];
    return [
      { source: "/brands/:path*", headers: longCache },
      { source: "/seed/:path*", headers: longCache },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/favicon.ico",
        destination: "/icon",
      },
    ];
  },
};

export default nextConfig;
