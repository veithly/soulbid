import { NextResponse } from "next/server";
import { listLots, lotCount } from "@/lib/store";
import { readVisitorId } from "@/lib/identity";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const scope = url.searchParams.get("scope") === "mine" ? "mine" : "all";
  const userId = scope === "mine" ? readVisitorId(req.headers.get("cookie")) : null;

  const lots = scope === "mine" && !userId ? [] : await listLots(userId ? { userId } : {});
  return NextResponse.json({
    scope,
    count: lots.length,
    allCount: await lotCount(),
    lots,
  });
}
