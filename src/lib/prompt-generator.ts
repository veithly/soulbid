import { getCloudflareEnv } from "./cloudflare.ts";
import {
  fallbackGeneratedPrompt,
  formatDrawingPrompt,
  isDrawablePrompt,
  normalizeDrawingPromptText,
  promptFromText,
  type Prompt,
} from "./prompts.ts";

type GeneratePromptOptions = {
  history?: string[];
  inspiration?: string;
};

const PROMPT_SYSTEM = `你是「灵魂拍卖行」的命题导演。请为 60 秒手机涂鸦游戏生成一个简单、好笑、可画的中文命题。

规则：
- 只输出 JSON：{"prompt":"请画出：..."}
- 命题结构优先使用：一个常见主体 + 一个好笑动作或道具。
- 主体必须容易画：动物、水果、食物、家电、日用品、天气物件。
- 避免抽象概念、复杂场景和难画设定，例如宇宙、外星、KPI、报销、赛博、资本、灵魂出窍。
- 可以参考 inspiration，但如果 inspiration 太抽象，就只保留轻松情绪，不保留原词。
- 避开 history 里出现过的题目。
- 语气要像中文互联网梗，但不要涉政、低俗或攻击具体群体。
- prompt 长度不超过 18 个中文字符。
- 好例子：戴墨镜的香蕉、喝奶茶的恐龙、开会的猫、跳舞的土豆。`;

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

export async function generateDrawingPrompt(options: GeneratePromptOptions = {}): Promise<Prompt> {
  const history = (options.history ?? []).map(normalizeDrawingPromptText).filter(Boolean);
  const inspiration = normalizeDrawingPromptText(options.inspiration ?? "");
  const cloudflareEnv = getCloudflareEnv();
  const key = cloudflareEnv?.OPENAI_API_KEY ?? process.env.OPENAI_API_KEY;
  const base = cloudflareEnv?.OPENAI_BASE_URL ?? process.env.OPENAI_BASE_URL;
  const model = cloudflareEnv?.OPENAI_DEFAULT_MODEL ?? process.env.OPENAI_DEFAULT_MODEL;

  if (!key || !base || !model) {
    return fallbackGeneratedPrompt({ history, inspiration });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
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
          { role: "system", content: PROMPT_SYSTEM },
          {
            role: "user",
            content: JSON.stringify({
              history: history.map(formatDrawingPrompt),
              inspiration: inspiration ? formatDrawingPrompt(inspiration) : "",
            }),
          },
        ],
        max_tokens: 400,
        temperature: 1,
      }),
    });
    if (!res.ok) return fallbackGeneratedPrompt({ history, inspiration });

    const data = await res.json();
    const content: string = data?.choices?.[0]?.message?.content ?? "";
    const parsed = extractJson(content);
    const text = normalizeDrawingPromptText(
      typeof parsed?.prompt === "string" ? parsed.prompt : "",
    );
    if (!isDrawablePrompt(text) || history.includes(text)) {
      return fallbackGeneratedPrompt({ history, inspiration });
    }
    return promptFromText(text, `ai-${Date.now().toString(36)}`);
  } catch {
    return fallbackGeneratedPrompt({ history, inspiration });
  } finally {
    clearTimeout(timeout);
  }
}
