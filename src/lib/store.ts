import type { Lot, Room, User } from "./types";
import { randomBidder, tierForPrice } from "./format";
import { SoulBidDb } from "./db";
import { getCloudflareEnv } from "./cloudflare";
import { SoulBidKvStore, type SoulBidKVNamespace } from "./kv-store";

export { SoulBidDb as FileLotStore };

const db = new SoulBidDb();
const kvStores = new WeakMap<SoulBidKVNamespace, SoulBidKvStore>();

function store() {
  const kv = getCloudflareEnv()?.SOULBID_KV;
  if (!kv) return db;

  const existing = kvStores.get(kv);
  if (existing) return existing;

  const created = new SoulBidKvStore(kv);
  kvStores.set(kv, created);
  return created;
}

export async function ensureUser(userId: string) {
  return store().ensureUser(userId);
}

export async function updateUserProfile(
  userId: string,
  input: { displayName?: string },
): Promise<User | undefined> {
  return store().updateUserProfile(userId, input);
}

export async function getUser(userId: string): Promise<User | undefined> {
  return store().getUser(userId);
}

export async function addLot(
  lot: Omit<Lot, "id" | "createdAt" | "ownerName" | "ownerAvatarUrl">,
): Promise<Lot> {
  return store().addLot(lot);
}

export async function getLot(id: string): Promise<Lot | undefined> {
  return store().getLot(id);
}

export async function listLots(options: { userId?: string } = {}): Promise<Lot[]> {
  return store().listLots(options);
}

export async function lotCount(options: { userId?: string } = {}): Promise<number> {
  return store().lotCount(options);
}

export async function bumpLot(id: string): Promise<Lot | undefined> {
  return store().bumpLot(id, {
    bidder: randomBidder(),
    tierForPrice,
  });
}

export async function createRoom(input: {
  code?: string;
  hostUserId: string;
  promptId: string;
  prompt: string;
  maxRounds?: number;
}): Promise<Room> {
  return store().createRoom(input);
}

export async function getRoom(code: string): Promise<Room | undefined> {
  return store().getRoom(code);
}

export async function joinRoom(code: string, userId: string): Promise<Room | undefined> {
  return store().joinRoom(code, userId);
}

export async function submitRoomLot(code: string, lot: Lot): Promise<Room | undefined> {
  return store().submitRoomLot(code, lot);
}

export async function advanceRoomRound(
  code: string,
  hostUserId: string,
  prompt: { promptId: string; prompt: string },
): Promise<Room | undefined> {
  return store().advanceRoomRound(code, hostUserId, prompt);
}
