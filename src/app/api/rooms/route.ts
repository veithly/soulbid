import { NextResponse } from "next/server";
import { createRoom, ensureUser } from "@/lib/store";
import { generateDrawingPrompt } from "@/lib/prompt-generator";
import { resolveVisitorSession } from "@/lib/identity";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const visitor = resolveVisitorSession(req.headers.get("cookie"));
    const user = await ensureUser(visitor.userId);
    const body = (await req.json().catch(() => ({}))) as { maxRounds?: number };
    const prompt = await generateDrawingPrompt();
    const room = await createRoom({
      hostUserId: user.id,
      promptId: prompt.id,
      prompt: prompt.text,
      maxRounds: Math.min(9, Math.max(1, Number(body.maxRounds) || 3)),
    });

    const res = NextResponse.json({ room });
    if (visitor.shouldSetCookie) {
      res.headers.append("Set-Cookie", visitor.cookieValue);
    }
    return res;
  } catch {
    return NextResponse.json({ error: "server error" }, { status: 500 });
  }
}
