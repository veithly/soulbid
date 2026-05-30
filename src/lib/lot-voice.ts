export type LotVoiceInput = {
  id?: string;
  prompt: string;
  tier: string;
  misread?: string | null;
  roast: string;
  shareCardCaption?: string | null;
  price: number;
};

const MAX_TTS_TEXT_LENGTH = 90;

function compactText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function trimSentence(value: string | null | undefined, maxLength: number): string {
  const text = compactText(value ?? "");
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).replace(/[，。！？、；：,.!?;:]+$/g, "");
}

export function spokenPriceLabel(n: number): string {
  if (n >= 10000) return `${(n / 10000).toFixed(n % 10000 === 0 ? 0 : 1)}万元`;
  if (!Number.isInteger(n)) return `${n.toFixed(2)}元`;
  return `${Math.round(n)}元`;
}

export function buildLotTtsText(lot: LotVoiceInput): string {
  const punchline = trimSentence(lot.shareCardCaption || lot.roast, 28);
  const misread = trimSentence(lot.misread, 24);
  const fallback = trimSentence(lot.roast, 36) || "这幅画成功把拍卖师看沉默了";
  const roast = punchline || fallback;
  const withMisread = misread ? `AI看成${misread}。` : "";
  const primary = `落槌，${spokenPriceLabel(lot.price)}。${withMisread}${roast}。`;
  if (primary.length <= MAX_TTS_TEXT_LENGTH) return primary;
  return `落槌，${spokenPriceLabel(lot.price)}。${roast}。`.slice(0, MAX_TTS_TEXT_LENGTH);
}

export function ttsCacheKey(lotId: string): string {
  return `soulbid_tts_${lotId}`;
}
