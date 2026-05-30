import { randomUUID } from "node:crypto";

export const VISITOR_COOKIE = "soulbid_visitor";

const VISITOR_MAX_AGE = 60 * 60 * 24 * 365;
const ABSTRACT_NAME_PREFIXES = [
  "虚空鉴藏员",
  "赛博落槌手",
  "量子涂鸦体",
  "乱码策展人",
  "反向达芬奇",
  "野生估价师",
] as const;

const ABSTRACT_NAME_SUFFIXES = [
  "二象限",
  "褶皱态",
  "低保真",
  "倒影版",
  "离线中",
  "未命名",
] as const;

export type VisitorSession = {
  userId: string;
  shouldSetCookie: boolean;
  cookieValue: string;
};

const validVisitorId = (value: string) => /^[a-zA-Z0-9_-]{8,80}$/.test(value);

export function makeVisitorId(): string {
  return `v_${randomUUID().replaceAll("-", "")}`;
}

export function displayNameForUser(userId: string): string {
  const hash = hashText(userId);
  const prefix = ABSTRACT_NAME_PREFIXES[hash % ABSTRACT_NAME_PREFIXES.length];
  const suffix =
    ABSTRACT_NAME_SUFFIXES[Math.floor(hash / ABSTRACT_NAME_PREFIXES.length) % ABSTRACT_NAME_SUFFIXES.length];
  return `${prefix}·${suffix}${String(hash % 1000).padStart(3, "0")}`;
}

export function diceBearAvatarUrl(seed: string): string {
  return `https://api.dicebear.com/10.x/bottts/svg?seed=${encodeURIComponent(seed)}`;
}

export function sanitizeDisplayName(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 18);
  return cleaned || fallback;
}

function hashText(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function readVisitorId(cookieHeader: string | null | undefined): string | null {
  if (!cookieHeader) return null;
  const cookies = cookieHeader.split(";");
  for (const cookie of cookies) {
    const [rawName, ...rawValue] = cookie.trim().split("=");
    if (rawName !== VISITOR_COOKIE) continue;
    const value = decodeURIComponent(rawValue.join("="));
    return validVisitorId(value) ? value : null;
  }
  return null;
}

export function visitorCookieValue(userId: string): string {
  return `${VISITOR_COOKIE}=${encodeURIComponent(
    userId,
  )}; Path=/; Max-Age=${VISITOR_MAX_AGE}; SameSite=Lax`;
}

export function resolveVisitorSession(
  cookieHeader: string | null | undefined,
  idFactory: () => string = makeVisitorId,
): VisitorSession {
  const existing = readVisitorId(cookieHeader);
  const userId = existing ?? idFactory();
  return {
    userId,
    shouldSetCookie: existing === null,
    cookieValue: visitorCookieValue(userId),
  };
}
