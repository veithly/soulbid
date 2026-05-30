import { NextResponse } from "next/server";
import { advanceRoomRound, ensureUser, getRoom, joinRoom } from "@/lib/store";
import { readVisitorId, resolveVisitorSession } from "@/lib/identity";
import { generateDrawingPrompt } from "@/lib/prompt-generator";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const room = await getRoom(code);
  if (!room) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const viewerId = readVisitorId(req.headers.get("cookie"));
  return NextResponse.json({
    room,
    viewerId,
    isHost: viewerId === room.hostUserId,
    isPlayer: room.players.some((player) => player.userId === viewerId),
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    const { code } = await params;
    const visitor = resolveVisitorSession(req.headers.get("cookie"));
    await ensureUser(visitor.userId);
    const body = (await req.json().catch(() => ({}))) as { action?: string };

    let room;
    if (body.action === "join") {
      room = await joinRoom(code, visitor.userId);
    } else if (body.action === "next") {
      const current = await getRoom(code);
      if (!current) return NextResponse.json({ error: "not found" }, { status: 404 });
      const previousRound = current.rounds.find((round) => round.roundNo === current.currentRound);
      const topSubmission = previousRound?.submissions
        .slice()
        .sort((a, b) => b.price - a.price)[0];
      const prompt = await generateDrawingPrompt({
        history: current.rounds.map((round) => round.prompt),
        inspiration: topSubmission?.nextPrompt ?? topSubmission?.misread ?? previousRound?.prompt,
      });
      room = await advanceRoomRound(code, visitor.userId, {
        promptId: prompt.id,
        prompt: prompt.text,
      });
      if (!room) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    } else {
      return NextResponse.json({ error: "unknown action" }, { status: 400 });
    }

    if (!room) return NextResponse.json({ error: "not found" }, { status: 404 });
    const res = NextResponse.json({ room });
    if (visitor.shouldSetCookie) {
      res.headers.append("Set-Cookie", visitor.cookieValue);
    }
    return res;
  } catch {
    return NextResponse.json({ error: "server error" }, { status: 500 });
  }
}
