// Curated drawing prompts (命题池). Keep them simple enough for 60s doodles.
export type Prompt = { id: string; text: string };

export const PROMPTS: Prompt[] = [
  { id: "p01", text: "戴墨镜的香蕉" },
  { id: "p02", text: "喝奶茶的恐龙" },
  { id: "p03", text: "开会的猫" },
  { id: "p04", text: "生气的电饭煲" },
  { id: "p05", text: "加班的企鹅" },
  { id: "p06", text: "打伞的蘑菇" },
  { id: "p07", text: "睡过头的闹钟" },
  { id: "p08", text: "跳舞的土豆" },
  { id: "p09", text: "自拍的仙人掌" },
  { id: "p10", text: "骑滑板的鸡蛋" },
  { id: "p11", text: "搬砖的乌龟" },
  { id: "p12", text: "迷路的雪人" },
  { id: "p13", text: "唱歌的杯子" },
  { id: "p14", text: "躲雨的云朵" },
  { id: "p15", text: "健身的鱼" },
  { id: "p16", text: "看书的西瓜" },
  { id: "p17", text: "遛狗的机器人" },
  { id: "p18", text: "打嗝的火山" },
  { id: "p19", text: "排队的月亮" },
  { id: "p20", text: "泡澡的包子" },
  { id: "p21", text: "跑步的拖鞋" },
  { id: "p22", text: "吃面的鲸鱼" },
  { id: "p23", text: "发呆的太阳" },
  { id: "p24", text: "上课的狗" },
  { id: "p25", text: "举铁的萝卜" },
  { id: "p26", text: "偷笑的雨伞" },
  { id: "p27", text: "打电话的袜子" },
  { id: "p28", text: "做梦的电视" },
  { id: "p29", text: "滑雪的饺子" },
  { id: "p30", text: "钓鱼的猫头鹰" },
];

export function pickPrompt(seed?: number): Prompt {
  const i =
    seed === undefined
      ? Math.floor(Math.random() * PROMPTS.length)
      : seed % PROMPTS.length;
  return PROMPTS[i];
}

type FallbackPromptOptions = {
  seed?: number;
  history?: string[];
  inspiration?: string;
};

const SIMPLE_SUBJECTS = [
  "香蕉",
  "恐龙",
  "猫",
  "电饭煲",
  "企鹅",
  "蘑菇",
  "闹钟",
  "土豆",
  "仙人掌",
  "鸡蛋",
  "乌龟",
  "雪人",
  "杯子",
  "云朵",
  "鱼",
  "西瓜",
  "机器人",
  "火山",
  "月亮",
  "包子",
  "拖鞋",
  "鲸鱼",
  "太阳",
  "狗",
  "萝卜",
  "雨伞",
  "袜子",
  "电视",
  "饺子",
  "猫头鹰",
];

const SIMPLE_ACTIONS = [
  "戴墨镜",
  "喝奶茶",
  "开会",
  "生气",
  "加班",
  "打伞",
  "睡过头",
  "跳舞",
  "自拍",
  "骑滑板",
  "搬砖",
  "迷路",
  "唱歌",
  "躲雨",
  "健身",
  "看书",
  "遛狗",
  "打嗝",
  "排队",
  "泡澡",
  "跑步",
  "吃面",
  "发呆",
  "上课",
  "举铁",
  "偷笑",
  "打电话",
  "做梦",
  "滑雪",
  "钓鱼",
];

const HARD_PROMPT_WORDS = [
  "宇宙",
  "外星",
  "报销",
  "KPI",
  "绩效",
  "赛博",
  "精神赔偿",
  "修仙",
  "资本",
  "时间管理局",
  "灵魂出窍",
  "五彩斑斓黑",
];

function choice<T>(items: T[], seed: number, offset: number): T {
  const x = Math.sin(seed * 97.13 + offset * 31.7) * 10000;
  const n = x - Math.floor(x);
  return items[Math.floor(n * items.length) % items.length];
}

function shortHash(value: string): string {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36).slice(0, 6);
}

export function normalizeDrawingPromptText(value: string): string {
  return String(value ?? "")
    .replace(/^请画出\s*[:：]\s*/u, "")
    .replace(/\s+/g, " ")
    .replace(/([\p{Script=Han}])\s+([\p{Script=Han}])/gu, "$1$2")
    .replace(/([\p{Script=Han}])\s+([a-zA-Z0-9])/gu, "$1$2")
    .replace(/([a-zA-Z0-9])\s+([\p{Script=Han}])/gu, "$1$2")
    .replace(/[。.!！?？]+$/u, "")
    .slice(0, 42)
    .trim();
}

export function isDrawablePrompt(value: string): boolean {
  const text = normalizeDrawingPromptText(value);
  if (!text || text.length > 18) return false;
  return !HARD_PROMPT_WORDS.some((word) => text.includes(word));
}

export function formatDrawingPrompt(value: string): string {
  const text = normalizeDrawingPromptText(value) || pickPrompt().text;
  return `请画出：${text}`;
}

export function promptFromText(value: string, id?: string): Prompt {
  const normalized = normalizeDrawingPromptText(value);
  const text = isDrawablePrompt(normalized) ? normalized : pickPrompt().text;
  return {
    id: id ?? `ai-${Date.now().toString(36)}-${shortHash(text)}`,
    text,
  };
}

export function fallbackGeneratedPrompt(options: FallbackPromptOptions = {}): Prompt {
  const seed = options.seed ?? Date.now() + Math.random() * 1000;
  const history = new Set((options.history ?? []).map(normalizeDrawingPromptText).filter(Boolean));
  const inspiration = normalizeDrawingPromptText(options.inspiration ?? "");

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const n = seed + attempt * 17;
    const subject = choice(SIMPLE_SUBJECTS, n, 1);
    const action = choice(SIMPLE_ACTIONS, n, 2);
    const text =
      inspiration && isDrawablePrompt(inspiration)
        ? `${action}的${inspiration}`
        : `${action}的${subject}`;
    const normalized = normalizeDrawingPromptText(text);
    if (isDrawablePrompt(normalized) && !history.has(normalized)) {
      return {
        id: `ai-fallback-${Math.abs(Math.trunc(seed)).toString(36)}-${shortHash(normalized)}`,
        text: normalized,
      };
    }
  }

  const fallback = pickPrompt(Math.abs(Math.trunc(seed)) + history.size);
  return {
    id: `ai-fallback-${Math.abs(Math.trunc(seed)).toString(36)}-${fallback.id}`,
    text: fallback.text,
  };
}
