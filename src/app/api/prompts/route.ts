import { NextResponse } from "next/server";
import { generateDrawingPrompt } from "@/lib/prompt-generator";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      history?: string[];
      inspiration?: string;
    };
    const prompt = await generateDrawingPrompt({
      history: Array.isArray(body.history) ? body.history : [],
      inspiration: typeof body.inspiration === "string" ? body.inspiration : "",
    });
    return NextResponse.json({ prompt });
  } catch {
    return NextResponse.json({ error: "server error" }, { status: 500 });
  }
}
