import { NextResponse } from "next/server";
import { withRoute, readJson } from "@/server/http/route";
import { attachUserIfPresent } from "@/server/http/auth";
import { analyticsService, collectSchema } from "@/server/services/analytics.service";

const BOT = /bot|crawl|spider|slurp|preview|lighthouse|headless|facebookexternalhit|monitor/i;

export const POST = withRoute(async (req) => {
  // Crawlers and the store's own admins shouldn't count as shoppers.
  if (BOT.test(req.headers.get("user-agent") ?? "")) return new NextResponse(null, { status: 204 });
  const user = attachUserIfPresent(req);
  if (user?.role === "ADMIN") return new NextResponse(null, { status: 204 });
  const input = collectSchema.parse(await readJson(req));
  await analyticsService.collect(input, user?.id ?? null);
  return new NextResponse(null, { status: 204 });
});
