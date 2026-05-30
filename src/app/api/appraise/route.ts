import { NextResponse } from "next/server";
import { appraise, AppraisalUpstreamError } from "@/lib/appraise";
import { addLot, ensureUser, submitRoomLot } from "@/lib/store";
import { randomBidder } from "@/lib/format";
import { resolveVisitorSession } from "@/lib/identity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const visitor = resolveVisitorSession(req.headers.get("cookie"));
    const user = await ensureUser(visitor.userId);
    const body = (await req.json()) as {
      prompt?: string;
      promptId?: string;
      image?: string;
      roomCode?: string;
    };
    const { prompt, promptId, image, roomCode } = body;
    if (!prompt || !image || !image.startsWith("data:image")) {
      return NextResponse.json({ error: "missing prompt or image" }, { status: 400 });
    }

    const a = await appraise(prompt, image);
    const lot = await addLot({
      userId: user.id,
      promptId: promptId ?? "",
      prompt,
      image,
      roast: a.roast,
      price: a.price,
      tier: a.tier,
      bidder: randomBidder(),
      source: a.source,
      visualRead: a.visualRead,
      misread: a.misread,
      reasoningPerformance: a.reasoningPerformance,
      debateRounds: a.debateRounds,
      provenanceStory: a.provenanceStory,
      artistDnaTitle: a.artistDnaTitle,
      restorationPrompt: a.restorationPrompt,
      nextPrompt: a.nextPrompt,
      shareCardCaption: a.shareCardCaption,
    });
    if (roomCode) {
      await submitRoomLot(roomCode, lot);
    }

    const res = NextResponse.json({
      id: lot.id,
      userId: user.id,
      ownerName: user.displayName,
      ownerAvatarUrl: user.avatarUrl,
      roomCode,
      ...a,
    });
    if (visitor.shouldSetCookie) {
      res.headers.append("Set-Cookie", visitor.cookieValue);
    }
    return res;
  } catch (error) {
    if (error instanceof AppraisalUpstreamError) {
      return NextResponse.json(
        {
          error: "appraisal upstream failed",
          detail: error.message,
          status: error.status,
        },
        { status: error.status && error.status >= 400 && error.status < 600 ? error.status : 502 },
      );
    }
    return NextResponse.json({ error: "server error" }, { status: 500 });
  }
}
