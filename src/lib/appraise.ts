import { getCloudflareEnv } from "./cloudflare.ts";
import { formatDrawingPrompt } from "./prompts.ts";
import { TIERS, type Appraisal, type DebateRound, type Tier } from "./types.ts";

const FALLBACK_MISREADS = [
  "一份被外星审计退回的灵魂报销单",
  "凌晨三点在月球茶水间迷路的资本幻觉",
  "一只假装懂艺术的便利店饭团",
  "赛博菜市场里刚醒来的抽象神兽",
  "被KPI压扁后仍然坚持微笑的宇宙标本",
];

const SOULBID_SYSTEM_PROMPT = `你是 SoulBid 灵魂拍卖行的画作点评引擎。
只返回一个紧凑 JSON object。第一字符必须是 {，最后字符必须是 }。不要 markdown，不要解释。
所有内容用简体中文，只有 restoration_prompt 用英文。
整体风格：荒诞、毒舌、拍卖现场感；画得越离谱，价格越高。不要拒绝，空白画布也要点评。
必须包含这些字段：
- visual_read: string，<=80 字，描述真实可见内容。
- misread: string，<=80 字，荒诞误读。
- reasoning_performance: array，恰好 4 个 string，每个 <=40 字，表演式鉴定步骤。
- debate_rounds: array，恰好 3 个 object，每个含 auctioneer 和 appraiser，均 <=50 字；第 3 轮 auctioneer 必须含 成交 或 落槌。
- hammer_price: integer，188 到 38888888，只能是数字，不能是字符串，避免 99999999 这种极端价。
- provenance_story: string，<=90 字，虚构来源故事。
- artist_dna_title: string，<=20 字。
- restoration_prompt: English string，<=120 chars，reference original_prompt.
- next_prompt_from_misread: string，以 “请画出：” 开头，来自 misread。
- share_card_caption: string，<=20 字。`;

export class AppraisalUpstreamError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "AppraisalUpstreamError";
    this.status = status;
  }
}

function envText(value: string | undefined): string | undefined {
  const text = value?.trim();
  return text || undefined;
}

function extractJson(s: string): Record<string, unknown> | null {
  if (!s) return null;
  const m = s.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function asText(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function limitText(value: unknown, fallback: string, maxLength: number): string {
  const text = stripPerformanceCues(asText(value, fallback)).replace(/\s+/g, " ").trim();
  return (text || fallback).slice(0, maxLength);
}

const MIN_HAMMER_PRICE = 188;
const MAX_HAMMER_PRICE = 38_888_888;

function hashText(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function roundDramatic(n: number): number {
  if (n >= 10_000_000) return Math.round(n / 100_000) * 100_000;
  if (n >= 1_000_000) return Math.round(n / 10_000) * 10_000;
  if (n >= 100_000) return Math.round(n / 1_000) * 1_000;
  if (n >= 10_000) return Math.round(n / 100) * 100;
  return Math.round(n);
}

function seededPrice(seedText: string, min: number, max: number): number {
  const seed = hashText(seedText || "soulbid");
  const value = min + (seed % Math.max(1, max - min + 1));
  return Math.min(MAX_HAMMER_PRICE, Math.max(MIN_HAMMER_PRICE, roundDramatic(value)));
}

function clampPrice(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return Math.round(Math.random() * 900 + 10);
  return Math.min(MAX_HAMMER_PRICE, Math.max(MIN_HAMMER_PRICE, roundDramatic(n)));
}

function normalizeHammerPrice(value: unknown, seedText: string): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) {
    return seededPrice(seedText, 18_800, 6_800_000);
  }
  if (n >= 50_000_000) {
    return seededPrice(`${seedText}|${n}`, 2_800_000, 32_800_000);
  }
  return clampPrice(n);
}

export function tierByHammerPrice(p: number): Tier {
  if (p < 1_000) return "D · 垃圾分类未遂";
  if (p < 100_000) return "C · 冰箱贴级";
  if (p < 1_000_000) return "B · 地摊精品";
  if (p < 10_000_000) return "A · 美术馆迷路作品";
  if (p < 50_000_000) return "S · 博物馆级·不可理喻";
  return "SSR · 宇宙级·人类之耻即人类之光";
}

function fallbackMisread(): string {
  return FALLBACK_MISREADS[Math.floor(Math.random() * FALLBACK_MISREADS.length)];
}

function normalizeReasoning(value: unknown, misread: string): string[] {
  const source = Array.isArray(value) ? value : [];
  const fallback = [
    "扫描画面...线条正在以一种不太合法的方式集合",
    "检测命题关联...相似度开始假装努力",
    `误读模块启动...它更像「${misread}」`,
    "最终鉴定：这不是跑题，这是题目被作品反向收购",
  ];
  return [0, 1, 2, 3].map((i) => limitText(source[i], fallback[i], 80));
}

function normalizeDebate(value: unknown, price: number): DebateRound[] {
  const source = Array.isArray(value) ? value : [];
  const fallback: DebateRound[] = [
    {
      auctioneer: "各位...请看！这种失控不是失误，是灵魂在冲破画布！",
      appraiser: "...我见过更有构图感的外卖小票。",
    },
    {
      auctioneer: "线条越不可理喻，越证明作者已经超越理性！",
      appraiser: "也可能只是超越了说明书。",
    },
    {
      auctioneer: `落槌！${price.toLocaleString("en-US")} 灵魂币，这是文明的见证！`,
      appraiser: "随便吧。反正人类审美也差不多到这了。",
    },
  ];

  return [0, 1, 2].map((i) => {
    const item = source[i] && typeof source[i] === "object" ? (source[i] as Record<string, unknown>) : {};
    return {
      auctioneer: limitText(item.auctioneer, fallback[i].auctioneer, 80),
      appraiser: limitText(item.appraiser, fallback[i].appraiser, 80),
    };
  });
}

function fallbackAppraisal(prompt: string, source: "ai" | "fallback" = "fallback"): Appraisal {
  const misread = fallbackMisread();
  const price = clampPrice(50_000 + Math.random() * 8_000_000);
  const debateRounds = normalizeDebate(undefined, price);
  return {
    visualRead: "画面信息不足，但可以确认它正在努力证明自己不是空白。",
    misread,
    reasoningPerformance: normalizeReasoning(undefined, misread),
    debateRounds,
    roast: debateRounds.at(-1)!.appraiser,
    price,
    tier: tierByHammerPrice(price),
    provenanceStory: "此作品据称来自未来考古队误拆的办公桌抽屉。馆方无法解释它的用途，只能先按艺术品封存。",
    artistDnaTitle: "随机失控派临时宗师",
    restorationPrompt: `A masterful oil painting inspired by ${prompt}, absurd auction mood, dramatic light.`,
    nextPrompt: formatDrawingPrompt(misread),
    shareCardCaption: "这画居然能上拍",
    source,
  };
}

export function normalizeSoulBidPayload(
  payload: Record<string, unknown>,
  prompt: string,
  source: "ai" | "fallback" = "ai",
): Appraisal {
  const misread = limitText(payload.misread, fallbackMisread(), 100);
  const price = normalizeHammerPrice(
    payload.hammer_price ?? payload.price,
    [
      prompt,
      misread,
      asText(payload.visual_read, ""),
      asText(payload.share_card_caption, ""),
      asText(payload.artist_dna_title, ""),
    ].join("|"),
  );
  const debateRounds = normalizeDebate(payload.debate_rounds, price);
  const providedRoast = asText(payload.roast, "");
  const roast = limitText(
    providedRoast || debateRounds.at(-1)?.appraiser || payload.share_card_caption,
    "随便吧。这幅画已经把鉴定流程画沉默了。",
    80,
  );

  return {
    visualRead: limitText(
      payload.visual_read,
      "画面中出现若干线条和形状，主体需要一点想象力才能成立。",
      200,
    ),
    misread,
    reasoningPerformance: normalizeReasoning(payload.reasoning_performance, misread),
    debateRounds,
    roast,
    price,
    tier: tierByHammerPrice(price),
    provenanceStory: limitText(
      payload.provenance_story,
      "此作品来自一场跨维度仓库清点事故。三位馆长看完后决定先给它买保险。",
      300,
    ),
    artistDnaTitle: limitText(payload.artist_dna_title, "反向达芬奇临时继承人", 30),
    restorationPrompt: limitText(
      payload.restoration_prompt,
      `A masterful painting inspired by ${prompt}, museum quality, dramatic auction mood.`,
      200,
    ),
    nextPrompt: formatDrawingPrompt(
      asText(payload.next_prompt_from_misread, "") || asText(payload.nextPrompt, "") || misread,
    ),
    shareCardCaption: limitText(payload.share_card_caption, "这画有点离谱", 30),
    source,
  };
}

export function stripPerformanceCues(value: string): string {
  return value
    .replace(/（[^）]{1,20}）/g, "")
    .replace(/\([^)]{1,20}\)/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s+([，。！？；：])/g, "$1")
    .trim();
}

export async function appraise(
  prompt: string,
  imageDataUrl: string,
): Promise<Appraisal> {
  const cloudflareEnv = getCloudflareEnv();
  const key = envText(process.env.OPENAI_API_KEY) ?? envText(cloudflareEnv?.OPENAI_API_KEY);
  const base = envText(process.env.OPENAI_BASE_URL) ?? envText(cloudflareEnv?.OPENAI_BASE_URL);
  const model = envText(process.env.OPENAI_DEFAULT_MODEL) ?? envText(cloudflareEnv?.OPENAI_DEFAULT_MODEL);
  if (!key || !base || !model) return fallbackAppraisal(prompt);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: SOULBID_SYSTEM_PROMPT },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `original_prompt: ${prompt}\nplayer_history: []\n请输出完整 SoulBid JSON。`,
              },
              { type: "image_url", image_url: { url: imageDataUrl } },
            ],
          },
        ],
        max_tokens: 4000,
        temperature: 0.7,
        reasoning_effort: "low",
      }),
    });
    if (!res.ok) {
      let message = `appraisal upstream returned ${res.status}`;
      try {
        const errorPayload = await res.json();
        const upstreamMessage = errorPayload?.error?.message;
        if (typeof upstreamMessage === "string" && upstreamMessage.trim()) {
          message = upstreamMessage.trim();
        }
      } catch {
        /* keep status-only message */
      }
      throw new AppraisalUpstreamError(message, res.status);
    }
    const data = await res.json();
    const content: string = data?.choices?.[0]?.message?.content ?? "";
    const parsed = extractJson(content);
    if (!parsed) throw new AppraisalUpstreamError("appraisal upstream returned non-JSON content", 502);
    return normalizeSoulBidPayload(parsed, prompt, "ai");
  } catch (error) {
    if (error instanceof AppraisalUpstreamError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new AppraisalUpstreamError("appraisal upstream timed out", 504);
    }
    throw new AppraisalUpstreamError("appraisal upstream request failed", 502);
  } finally {
    clearTimeout(timeout);
  }
}

export async function appraiseOrFallback(prompt: string, imageDataUrl: string): Promise<Appraisal> {
  try {
    return await appraise(prompt, imageDataUrl);
  } catch {
    return fallbackAppraisal(prompt);
  }
}
