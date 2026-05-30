export function formatPrice(n: number): string {
  if (n > 0 && n < 100 && !Number.isInteger(n)) return `¥${n.toFixed(2)}`;
  return `¥${Math.round(n).toLocaleString("en-US")}`;
}

const BIDDERS = [
  "散财童子",
  "不买立省一百亿",
  "张江在逃董事长",
  "摸鱼办主任",
  "魔都隐形富豪",
  "一只小韭菜",
  "江湖散人",
  "今天也要加油鸭",
  "喵呜不吃鱼",
  "资本跑路中",
  "梭哈艺术家",
  "退退退大师",
];

export function randomBidder(): string {
  return BIDDERS[Math.floor(Math.random() * BIDDERS.length)];
}

const TIER_COLOR: Record<string, string> = {
  垃圾场之火: "#9ca3af",
  流派不明: "#a78bfa",
  抽象新秀: "#60a5fa",
  行为艺术: "#34d399",
  大师之作: "#f59e0b",
  镇馆之宝: "#f43f5e",
  "D · 垃圾分类未遂": "#9ca3af",
  "C · 冰箱贴级": "#a78bfa",
  "B · 地摊精品": "#60a5fa",
  "A · 美术馆迷路作品": "#34d399",
  "S · 博物馆级·不可理喻": "#f59e0b",
  "SSR · 宇宙级·人类之耻即人类之光": "#f43f5e",
};

export function tierColor(tier: string): string {
  return TIER_COLOR[tier] ?? "#d4af37";
}

export function tierForPrice(p: number): string {
  if (p < 1_000) return "D · 垃圾分类未遂";
  if (p < 100_000) return "C · 冰箱贴级";
  if (p < 1_000_000) return "B · 地摊精品";
  if (p < 10_000_000) return "A · 美术馆迷路作品";
  if (p < 50_000_000) return "S · 博物馆级·不可理喻";
  return "SSR · 宇宙级·人类之耻即人类之光";
}
