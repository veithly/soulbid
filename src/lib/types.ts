export const TIERS = [
  "D · 垃圾分类未遂",
  "C · 冰箱贴级",
  "B · 地摊精品",
  "A · 美术馆迷路作品",
  "S · 博物馆级·不可理喻",
  "SSR · 宇宙级·人类之耻即人类之光",
] as const;

export type Tier = (typeof TIERS)[number];

export type DebateRound = {
  auctioneer: string;
  appraiser: string;
};

export type Appraisal = {
  roast: string;
  price: number;
  tier: string;
  source: "ai" | "fallback";
  visualRead: string;
  misread: string;
  reasoningPerformance: string[];
  debateRounds: DebateRound[];
  provenanceStory: string;
  artistDnaTitle: string;
  restorationPrompt: string;
  nextPrompt: string;
  shareCardCaption: string;
};

export type User = {
  id: string;
  displayName: string;
  avatarUrl: string;
  createdAt: number;
};

export type BidRecord = {
  id: string;
  bidder: string;
  amount: number;
  fromPrice: number;
  toPrice: number;
  createdAt: number;
};

export type Lot = {
  id: string;
  userId: string;
  ownerName: string;
  ownerAvatarUrl: string;
  promptId: string;
  prompt: string;
  image: string; // PNG data URL of the doodle
  roast: string;
  price: number;
  tier: string;
  bidder: string;
  bids?: number;
  bidHistory?: BidRecord[];
  source: "ai" | "fallback";
  visualRead?: string;
  misread?: string;
  reasoningPerformance?: string[];
  debateRounds?: DebateRound[];
  provenanceStory?: string;
  artistDnaTitle?: string;
  restorationPrompt?: string;
  nextPrompt?: string;
  shareCardCaption?: string;
  createdAt: number;
};

export type RoomPlayer = {
  userId: string;
  displayName: string;
  avatarUrl: string;
  joinedAt: number;
};

export type RoomSubmission = {
  lotId: string;
  userId: string;
  ownerName: string;
  ownerAvatarUrl: string;
  promptId: string;
  prompt: string;
  image: string;
  roast: string;
  price: number;
  tier: string;
  visualRead?: string;
  misread?: string;
  reasoningPerformance?: string[];
  debateRounds?: DebateRound[];
  provenanceStory?: string;
  artistDnaTitle?: string;
  restorationPrompt?: string;
  nextPrompt?: string;
  shareCardCaption?: string;
  submittedAt: number;
};

export type RoomRound = {
  roundNo: number;
  promptId: string;
  prompt: string;
  startedAt: number;
  submissions: RoomSubmission[];
};

export type Room = {
  code: string;
  hostUserId: string;
  status: "drawing";
  currentRound: number;
  maxRounds: number;
  players: RoomPlayer[];
  rounds: RoomRound[];
  createdAt: number;
  updatedAt: number;
};
