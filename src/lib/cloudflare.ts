import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { SoulBidKVNamespace } from "./kv-store";

export type SoulBidRuntimeEnv = {
  SOULBID_KV?: SoulBidKVNamespace;
  OPENAI_API_KEY?: string;
  OPENAI_BASE_URL?: string;
  OPENAI_DEFAULT_MODEL?: string;
  MIMO_TTS_API_KEY?: string;
  MIMO_TTS_BASE_URL?: string;
  MIMO_TTS_MODEL?: string;
  MIMO_TTS_VOICE?: string;
};

export function getCloudflareEnv(): SoulBidRuntimeEnv | null {
  try {
    return getCloudflareContext().env as SoulBidRuntimeEnv;
  } catch {
    return null;
  }
}
