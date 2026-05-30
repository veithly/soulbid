import { Buffer } from "node:buffer";

export type MimoTtsRequest = {
  model: string;
  messages: Array<{
    role: "user" | "assistant";
    content: string;
  }>;
  modalities: ["text", "audio"];
  audio: {
    format: "wav";
    voice: string;
  };
};

export type MimoTtsAudio = {
  mimeType: "audio/wav";
  bytes: Buffer;
};

export type MimoTtsConfigEnv = {
  MIMO_TTS_API_KEY?: string;
  MIMO_TTS_BASE_URL?: string;
  MIMO_TTS_MODEL?: string;
  MIMO_TTS_VOICE?: string;
};

const DEFAULT_MODEL = "mimo-v2.5-tts";
const DEFAULT_VOICE = "苏打";
const DEFAULT_BASE_URL = "https://api.xiaomimimo.com/v1";
const DEFAULT_INSTRUCTION =
  "你是灵魂拍卖行的荒诞拍卖师，语气要阴阳怪气、夸张、抽象、有落槌节奏，但吐字清楚，不要解释舞台指令。";

function cleanEnv(value: string | undefined): string | undefined {
  const text = value?.trim();
  return text || undefined;
}

export function resolveMimoTtsConfig(env: MimoTtsConfigEnv) {
  return {
    apiKey: cleanEnv(env.MIMO_TTS_API_KEY),
    baseUrl: cleanEnv(env.MIMO_TTS_BASE_URL) ?? DEFAULT_BASE_URL,
    model: cleanEnv(env.MIMO_TTS_MODEL) ?? DEFAULT_MODEL,
    voice: cleanEnv(env.MIMO_TTS_VOICE) ?? DEFAULT_VOICE,
  };
}

export function buildMimoTtsRequest({
  text,
  voice = DEFAULT_VOICE,
  model = DEFAULT_MODEL,
  instruction = DEFAULT_INSTRUCTION,
}: {
  text: string;
  voice?: string;
  model?: string;
  instruction?: string;
}): MimoTtsRequest {
  return {
    model,
    messages: [
      {
        role: "user",
        content: instruction,
      },
      {
        role: "assistant",
        content: text,
      },
    ],
    modalities: ["text", "audio"],
    audio: {
      format: "wav",
      voice,
    },
  };
}

export function extractMimoAudio(payload: unknown): MimoTtsAudio | null {
  const data = (payload as { choices?: Array<{ message?: { audio?: { data?: unknown } } }> })
    ?.choices?.[0]?.message?.audio?.data;
  if (typeof data !== "string" || !data) return null;
  return {
    mimeType: "audio/wav",
    bytes: Buffer.from(data, "base64"),
  };
}
