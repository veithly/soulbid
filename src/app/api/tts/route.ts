import { NextResponse } from "next/server";
import { getCloudflareEnv } from "@/lib/cloudflare";
import { buildMimoTtsRequest, extractMimoAudio, resolveMimoTtsConfig } from "@/lib/tts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function envValue(key: "MIMO_TTS_API_KEY" | "MIMO_TTS_BASE_URL" | "MIMO_TTS_MODEL" | "MIMO_TTS_VOICE") {
  const cloudflareEnv = getCloudflareEnv();
  return process.env[key]?.trim() || cloudflareEnv?.[key]?.trim();
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { text?: string };
    const text = body.text?.replace(/\s+/g, " ").trim().slice(0, 140);
    if (!text) {
      return NextResponse.json({ error: "missing text" }, { status: 400 });
    }

    const { apiKey, baseUrl, model, voice } = resolveMimoTtsConfig({
      MIMO_TTS_API_KEY: envValue("MIMO_TTS_API_KEY"),
      MIMO_TTS_BASE_URL: envValue("MIMO_TTS_BASE_URL"),
      MIMO_TTS_MODEL: envValue("MIMO_TTS_MODEL"),
      MIMO_TTS_VOICE: envValue("MIMO_TTS_VOICE"),
    });
    if (!apiKey) {
      return NextResponse.json({ error: "tts key missing" }, { status: 503 });
    }

    const upstream = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(buildMimoTtsRequest({ text, model, voice })),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: "tts upstream failed", status: upstream.status },
        { status: 502 },
      );
    }

    const payload = await upstream.json();
    const audio = extractMimoAudio(payload);
    if (!audio) {
      return NextResponse.json({ error: "tts audio missing" }, { status: 502 });
    }

    const audioBody = new Uint8Array(audio.bytes.byteLength);
    audioBody.set(audio.bytes);
    return new Response(audioBody.buffer, {
      headers: {
        "Content-Type": audio.mimeType,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "server error" }, { status: 500 });
  }
}
