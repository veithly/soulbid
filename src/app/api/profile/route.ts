import { NextResponse } from "next/server";
import { ensureUser, updateUserProfile } from "@/lib/store";
import { resolveVisitorSession } from "@/lib/identity";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const visitor = resolveVisitorSession(req.headers.get("cookie"));
  const user = await ensureUser(visitor.userId);
  const res = NextResponse.json({ user });
  if (visitor.shouldSetCookie) {
    res.headers.append("Set-Cookie", visitor.cookieValue);
  }
  return res;
}

export async function POST(req: Request) {
  try {
    const visitor = resolveVisitorSession(req.headers.get("cookie"));
    const body = (await req.json().catch(() => ({}))) as { displayName?: string };
    const user = await updateUserProfile(visitor.userId, {
      displayName: body.displayName,
    });
    const res = NextResponse.json({ user });
    if (visitor.shouldSetCookie) {
      res.headers.append("Set-Cookie", visitor.cookieValue);
    }
    return res;
  } catch {
    return NextResponse.json({ error: "server error" }, { status: 500 });
  }
}
