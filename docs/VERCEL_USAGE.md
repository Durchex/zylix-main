# Keeping ZylixStore inside Vercel's limits

This is the checklist for deploying ZylixStore on a Vercel account without it
using up the plan. It also records what used to burn resources, so nobody
reintroduces it.

## What used to burn resources (all fixed in the code)

| Problem | Effect | Fix |
|---|---|---|
| Every product photo went through Vercel's image optimizer | Thousands of metered "transformations" and image bandwidth | Photos load straight from Cloudinary (`src/lib/cloudinary-loader.ts`) |
| Every link pre-loaded its page when it scrolled into view | 50–115 hidden serverless calls per page view | Links don't prefetch (`src/components/ui/AppLink.tsx`) |
| Home page rebuilt from scratch for every visitor | A function plus ~25 lookups per visit | Cached (ISR) and guarded against caching a broken render |
| Catalog API not cached | Every repeat request woke a function and the database | `Cache-Control: s-maxage` on public catalog routes |
| Category/brand lists re-requested on every page | One function call per page | Remembered in the browser (`src/lib/memo-request.ts`) |
| Slow or unreachable database | Functions waited 10 s, then retried | 4 s timeout, small connection pool, no retry on timeouts |
| No crawler rules | Bots followed every filter/sort/search URL | `src/app/robots.ts` + `sitemap.ts` |
| Builds on every branch, three projects on one repo | Triple the build minutes | `ignoreCommand` in `vercel.json`; one project only |

A visit to the home page is now about 30 requests (it was about 300).

## Setting up the new Vercel account

1. **One project only.** Import this repo once. Do not connect it to a second
   project — each connected project builds every push on its own.
2. **Root Directory:** `apps/web`. Framework: Next.js. Production branch: `main`.
3. **Environment variables:** copy the list from `.env.example`. Set
   `APP_URL` to the production address (`https://www.zylixstore.online`).
4. **Branches:** `vercel.json` skips builds for every branch except `main`, so
   working branches and pull requests don't consume build minutes.
5. **Function region** (Project → Settings → Functions): pick the region closest
   to your MongoDB Atlas cluster. A far-apart pair makes every query slower, and
   slower queries are billed as longer function time.
6. **MongoDB Atlas:** Network Access must allow Vercel (usually `0.0.0.0/0`),
   and the cluster must not be paused. Use a tier with enough connections —
   each serverless instance opens a small pool.
7. **Firewall** (Project → Firewall):
   - Turn on **Bot Protection**.
   - Add a **rate limit** on `/api/*` (for example 100 requests per minute per
     IP).
   - Leave **Attack Challenge Mode** off unless the site is under attack; it
     makes every visitor solve a challenge.
8. **Don't enable** Web Analytics or Speed Insights unless you need them — they
   are metered separately.
9. **Cloudinary** now does the photo resizing, so watch its usage page too.

## Checking usage (once a week for the first month)

Open the account's **Usage** page and look at these. Rough expectations for a
store of this size are in brackets:

- **Edge Requests** and **Function Invocations** — should track real visitors,
  not run into the hundreds of thousands a day. A sudden jump means bot traffic
  or something that is polling.
- **Image Optimization** — should stay at zero. If it climbs, something is using
  `/_next/image` again.
- **Fast Origin Transfer / Fast Data Transfer** — large product photos or
  uncached API responses show up here.
- **Function Duration** — should be small. Large values usually mean a slow or
  unreachable database.
- **Build Minutes** — roughly one build per push to `main`.

## Rules for future changes

- Don't switch images back to Vercel's optimizer.
- Don't add `prefetch` to product or category links.
- Don't add `export const revalidate = 0` or `dynamic = "force-dynamic"` to
  catalog pages.
- New public, read-only API routes should pass `cache: { sMaxAge: ... }` to
  `withRoute`.
- Never poll an API from the browser on a timer.
