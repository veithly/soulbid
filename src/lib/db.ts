import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { diceBearAvatarUrl, displayNameForUser, sanitizeDisplayName } from "./identity.ts";
import type { BidRecord, Lot, Room, RoomPlayer, User } from "./types.ts";

type DbState = {
  users: User[];
  lots: Lot[];
  rooms: Room[];
};

type NewLot = Omit<Lot, "id" | "userId" | "ownerName" | "ownerAvatarUrl" | "createdAt"> & {
  ownerId?: string;
  userId?: string;
  id?: string;
  createdAt?: number;
};

type ListLotsOptions = {
  ownerId?: string;
  userId?: string;
};

type NewRoom = {
  code?: string;
  hostUserId: string;
  promptId: string;
  prompt: string;
  maxRounds?: number;
};

type RoundPrompt = {
  promptId: string;
  prompt: string;
};

type UserProfileUpdate = {
  displayName?: string;
};

const EMPTY_DB: DbState = { users: [], lots: [], rooms: [] };

function roomCode(value = Math.random().toString(36).slice(2, 8)): string {
  return value.replace(/[^a-z0-9]/gi, "").slice(0, 6).toUpperCase();
}

function cloneDb(db: DbState): DbState {
  return {
    users: db.users.map((user) => ({ ...user })),
    lots: db.lots.map((lot) => ({ ...lot })),
    rooms: db.rooms.map((room) => ({ ...room })),
  };
}

function normalizeDb(value: unknown): DbState {
  if (!value || typeof value !== "object") return cloneDb(EMPTY_DB);
  const maybe = value as Partial<DbState>;
  const users = Array.isArray(maybe.users)
    ? maybe.users.map(normalizeUser).filter((user): user is User => Boolean(user))
    : [];
  const userById = new Map(users.map((user) => [user.id, user]));
  return {
    users,
    lots: Array.isArray(maybe.lots)
      ? maybe.lots.map((lot) => normalizeLot(lot, userById)).filter((lot): lot is Lot => Boolean(lot))
      : [],
    rooms: Array.isArray(maybe.rooms)
      ? maybe.rooms.map((room) => normalizeRoom(room, userById)).filter((room): room is Room => Boolean(room))
      : [],
  };
}

function defaultUser(userId: string): User {
  return {
    id: userId,
    displayName: displayNameForUser(userId),
    avatarUrl: diceBearAvatarUrl(userId),
    createdAt: Date.now(),
  };
}

function normalizeUser(value: unknown): User | null {
  if (!value || typeof value !== "object") return null;
  const maybe = value as Partial<User>;
  if (typeof maybe.id !== "string" || !maybe.id) return null;
  const fallbackName = displayNameForUser(maybe.id);
  return {
    id: maybe.id,
    displayName: sanitizeDisplayName(maybe.displayName, fallbackName),
    avatarUrl:
      typeof maybe.avatarUrl === "string" && maybe.avatarUrl
        ? maybe.avatarUrl
        : diceBearAvatarUrl(maybe.id),
    createdAt: typeof maybe.createdAt === "number" ? maybe.createdAt : Date.now(),
  };
}

function normalizeBidHistory(value: unknown): BidRecord[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const maybe = item as Partial<BidRecord>;
      if (typeof maybe.id !== "string" || typeof maybe.bidder !== "string") return null;
      if (
        typeof maybe.amount !== "number" ||
        typeof maybe.fromPrice !== "number" ||
        typeof maybe.toPrice !== "number"
      ) {
        return null;
      }
      return {
        id: maybe.id,
        bidder: maybe.bidder,
        amount: maybe.amount,
        fromPrice: maybe.fromPrice,
        toPrice: maybe.toPrice,
        createdAt: typeof maybe.createdAt === "number" ? maybe.createdAt : Date.now(),
      };
    })
    .filter((item): item is BidRecord => Boolean(item));
}

function normalizeLot(value: unknown, userById: Map<string, User>): Lot | null {
  if (!value || typeof value !== "object") return null;
  const maybe = value as Partial<Lot>;
  if (typeof maybe.id !== "string" || typeof maybe.userId !== "string") return null;
  const owner = userById.get(maybe.userId);
  return {
    ...(maybe as Lot),
    bidHistory: normalizeBidHistory(maybe.bidHistory),
    ownerName:
      typeof maybe.ownerName === "string" && maybe.ownerName
        ? maybe.ownerName
        : owner?.displayName ?? displayNameForUser(maybe.userId),
    ownerAvatarUrl:
      typeof maybe.ownerAvatarUrl === "string" && maybe.ownerAvatarUrl
        ? maybe.ownerAvatarUrl
        : owner?.avatarUrl ?? diceBearAvatarUrl(maybe.userId),
  };
}

function cloneLot(lot: Lot): Lot {
  return {
    ...lot,
    bidHistory: lot.bidHistory?.map((bid) => ({ ...bid })),
  };
}

function normalizeRoom(value: unknown, userById: Map<string, User>): Room | null {
  if (!value || typeof value !== "object") return null;
  const maybe = value as Partial<Room>;
  if (typeof maybe.code !== "string" || typeof maybe.hostUserId !== "string") return null;
  const players = Array.isArray(maybe.players)
    ? maybe.players
        .map((player) => normalizeRoomPlayer(player, userById))
        .filter((player): player is RoomPlayer => Boolean(player))
    : [];
  return {
    ...(maybe as Room),
    players,
    rounds: Array.isArray(maybe.rounds)
      ? maybe.rounds.map((round) => ({
          ...round,
          submissions: Array.isArray(round.submissions)
            ? round.submissions
                .map((submission) => normalizeRoomSubmission(submission, round, userById))
                .filter((submission): submission is NonNullable<typeof submission> => Boolean(submission))
            : [],
        }))
      : [],
  };
}

function normalizeRoomPlayer(value: unknown, userById: Map<string, User>): RoomPlayer | null {
  if (!value || typeof value !== "object") return null;
  const maybe = value as Partial<RoomPlayer>;
  if (typeof maybe.userId !== "string") return null;
  const user = userById.get(maybe.userId);
  return {
    userId: maybe.userId,
    displayName: sanitizeDisplayName(maybe.displayName, user?.displayName ?? displayNameForUser(maybe.userId)),
    avatarUrl:
      typeof maybe.avatarUrl === "string" && maybe.avatarUrl
        ? maybe.avatarUrl
        : user?.avatarUrl ?? diceBearAvatarUrl(maybe.userId),
    joinedAt: typeof maybe.joinedAt === "number" ? maybe.joinedAt : Date.now(),
  };
}

function normalizeRoomSubmission(
  value: unknown,
  round: { promptId?: string; prompt?: string },
  userById: Map<string, User>,
) {
  if (!value || typeof value !== "object") return null;
  const maybe = value as Partial<Room["rounds"][number]["submissions"][number]>;
  if (typeof maybe.lotId !== "string" || typeof maybe.userId !== "string") return null;
  const user = userById.get(maybe.userId);
  return {
    ...(maybe as Room["rounds"][number]["submissions"][number]),
    ownerName: sanitizeDisplayName(maybe.ownerName, user?.displayName ?? displayNameForUser(maybe.userId)),
    ownerAvatarUrl:
      typeof maybe.ownerAvatarUrl === "string" && maybe.ownerAvatarUrl
        ? maybe.ownerAvatarUrl
        : user?.avatarUrl ?? diceBearAvatarUrl(maybe.userId),
    promptId: typeof maybe.promptId === "string" ? maybe.promptId : round.promptId ?? "",
    prompt: typeof maybe.prompt === "string" ? maybe.prompt : round.prompt ?? "",
  };
}

export class SoulBidDb {
  private queue = Promise.resolve();
  private readonly filePath: string;

  constructor(filePath = process.env.SOULBID_DB_PATH ?? join(process.cwd(), ".data", "soulbid.json")) {
    this.filePath = filePath;
  }

  async ensureUser(userId: string): Promise<User> {
    return this.mutate((db) => {
      const existing = db.users.find((user) => user.id === userId);
      if (existing) return { ...existing };

      const user: User = {
        id: userId,
        displayName: displayNameForUser(userId),
        avatarUrl: diceBearAvatarUrl(userId),
        createdAt: Date.now(),
      };
      db.users.push(user);
      return { ...user };
    });
  }

  async updateUserProfile(userId: string, input: UserProfileUpdate): Promise<User | undefined> {
    return this.mutate((db) => {
      const user = this.ensureUserInState(db, userId);
      if (input.displayName !== undefined) {
        user.displayName = sanitizeDisplayName(input.displayName, displayNameForUser(user.id));
      }
      if (!user.avatarUrl) user.avatarUrl = diceBearAvatarUrl(user.id);
      this.propagateUserProfile(db, user);
      return { ...user };
    });
  }

  async getUser(userId: string): Promise<User | undefined> {
    const db = await this.read();
    const user = db.users.find((item) => item.id === userId);
    return user ? { ...user } : undefined;
  }

  async addLot(input: NewLot): Promise<Lot> {
    const userId = input.userId ?? input.ownerId;
    if (!userId) throw new Error("addLot requires ownerId or userId");

    return this.mutate((db) => {
      let user = db.users.find((item) => item.id === userId);
      if (!user) {
        user = defaultUser(userId);
        db.users.push(user);
      }

      const lot: Lot = {
        id: input.id ?? randomUUID().replaceAll("-", "").slice(0, 9),
        userId,
        ownerName: user.displayName,
        ownerAvatarUrl: user.avatarUrl,
        promptId: input.promptId,
        prompt: input.prompt,
        image: input.image,
        roast: input.roast,
        price: input.price,
        tier: input.tier,
        bidder: input.bidder,
        bids: input.bids ?? 0,
        bidHistory: input.bidHistory ?? [],
        source: input.source,
        visualRead: input.visualRead,
        misread: input.misread,
        reasoningPerformance: input.reasoningPerformance,
        debateRounds: input.debateRounds,
        provenanceStory: input.provenanceStory,
        artistDnaTitle: input.artistDnaTitle,
        restorationPrompt: input.restorationPrompt,
        nextPrompt: input.nextPrompt,
        shareCardCaption: input.shareCardCaption,
        createdAt: input.createdAt ?? Date.now(),
      };
      db.lots.push(lot);
      return cloneLot(lot);
    });
  }

  async getLot(id: string): Promise<Lot | undefined> {
    const db = await this.read();
    const lot = db.lots.find((item) => item.id === id);
    return lot ? cloneLot(lot) : undefined;
  }

  async listLots(options: ListLotsOptions = {}): Promise<Lot[]> {
    const db = await this.read();
    const userId = options.userId ?? options.ownerId;
    return db.lots
      .filter((lot) => !userId || lot.userId === userId)
      .sort((a, b) => b.price - a.price || b.createdAt - a.createdAt)
      .map(cloneLot);
  }

  async lotCount(options: ListLotsOptions = {}): Promise<number> {
    return (await this.listLots(options)).length;
  }

  async bumpLot(
    id: string,
    options: {
      bidRatio?: number;
      bidder?: string;
      tierForPrice?: (price: number) => string;
    } = {},
  ): Promise<Lot | undefined> {
    return this.mutate((db) => {
      const lot = db.lots.find((item) => item.id === id);
      if (!lot) return undefined;
      const ratio = options.bidRatio ?? 0.1 + Math.random() * 0.45;
      const fromPrice = lot.price;
      const by = Math.max(1, Math.round(fromPrice * ratio));
      const toPrice = Math.min(99_999_999, fromPrice + by);
      const bidder = options.bidder ?? lot.bidder;
      lot.price = toPrice;
      lot.bids = (lot.bids ?? 0) + 1;
      lot.bidder = bidder;
      lot.bidHistory = [
        ...(lot.bidHistory ?? []),
        {
          id: randomUUID().replaceAll("-", "").slice(0, 9),
          bidder,
          amount: Math.max(0, toPrice - fromPrice),
          fromPrice,
          toPrice,
          createdAt: Date.now(),
        },
      ];
      if (options.tierForPrice) lot.tier = options.tierForPrice(lot.price);
      return cloneLot(lot);
    });
  }

  async createRoom(input: NewRoom): Promise<Room> {
    return this.mutate((db) => {
      const host = this.ensureUserInState(db, input.hostUserId);
      const code = input.code ? roomCode(input.code) : this.nextRoomCode(db);
      if (db.rooms.some((room) => room.code === code)) {
        throw new Error("room already exists");
      }

      const now = Date.now();
      const player = this.playerForUser(host, now);
      const room: Room = {
        code,
        hostUserId: host.id,
        status: "drawing",
        currentRound: 1,
        maxRounds: input.maxRounds ?? 3,
        players: [player],
        rounds: [
          {
            roundNo: 1,
            promptId: input.promptId,
            prompt: input.prompt,
            startedAt: now,
            submissions: [],
          },
        ],
        createdAt: now,
        updatedAt: now,
      };
      db.rooms.push(room);
      return this.cloneRoom(room);
    });
  }

  async getRoom(code: string): Promise<Room | undefined> {
    const db = await this.read();
    const room = db.rooms.find((item) => item.code === roomCode(code));
    return room ? this.cloneRoom(room) : undefined;
  }

  async joinRoom(code: string, userId: string): Promise<Room | undefined> {
    return this.mutate((db) => {
      const room = db.rooms.find((item) => item.code === roomCode(code));
      if (!room) return undefined;
      const user = this.ensureUserInState(db, userId);
      if (!room.players.some((player) => player.userId === user.id)) {
        room.players.push(this.playerForUser(user, Date.now()));
        room.updatedAt = Date.now();
      }
      return this.cloneRoom(room);
    });
  }

  async submitRoomLot(code: string, lot: Lot): Promise<Room | undefined> {
    return this.mutate((db) => {
      const room = db.rooms.find((item) => item.code === roomCode(code));
      if (!room) return undefined;
      const round = room.rounds.find((item) => item.roundNo === room.currentRound);
      if (!round) return undefined;
      this.ensureUserInState(db, lot.userId);
      if (!room.players.some((player) => player.userId === lot.userId)) {
        const user = this.ensureUserInState(db, lot.userId);
        room.players.push({
          userId: user.id,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          joinedAt: Date.now(),
        });
      }
      round.submissions = round.submissions.filter((item) => item.userId !== lot.userId);
      round.submissions.push({
        lotId: lot.id,
        userId: lot.userId,
        ownerName: lot.ownerName,
        ownerAvatarUrl: lot.ownerAvatarUrl,
        promptId: lot.promptId,
        prompt: lot.prompt,
        image: lot.image,
        roast: lot.roast,
        price: lot.price,
        tier: lot.tier,
        visualRead: lot.visualRead,
        misread: lot.misread,
        reasoningPerformance: lot.reasoningPerformance,
        debateRounds: lot.debateRounds,
        provenanceStory: lot.provenanceStory,
        artistDnaTitle: lot.artistDnaTitle,
        restorationPrompt: lot.restorationPrompt,
        nextPrompt: lot.nextPrompt,
        shareCardCaption: lot.shareCardCaption,
        submittedAt: Date.now(),
      });
      room.updatedAt = Date.now();
      return this.cloneRoom(room);
    });
  }

  async advanceRoomRound(
    code: string,
    hostUserId: string,
    prompt: RoundPrompt,
  ): Promise<Room | undefined> {
    return this.mutate((db) => {
      const room = db.rooms.find((item) => item.code === roomCode(code));
      if (!room || room.hostUserId !== hostUserId || room.currentRound >= room.maxRounds) {
        return undefined;
      }

      const now = Date.now();
      room.currentRound += 1;
      room.rounds.push({
        roundNo: room.currentRound,
        promptId: prompt.promptId,
        prompt: prompt.prompt,
        startedAt: now,
        submissions: [],
      });
      room.updatedAt = now;
      return this.cloneRoom(room);
    });
  }

  private async read(): Promise<DbState> {
    try {
      return normalizeDb(JSON.parse(await readFile(this.filePath, "utf8")));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return cloneDb(EMPTY_DB);
      throw error;
    }
  }

  private async write(db: DbState): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const tempPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tempPath, `${JSON.stringify(db, null, 2)}\n`, "utf8");
    await rename(tempPath, this.filePath);
  }

  private async mutate<T>(fn: (db: DbState) => T): Promise<T> {
    const run = async () => {
      const db = await this.read();
      const result = fn(db);
      await this.write(db);
      return result;
    };
    const next = this.queue.then(run, run);
    this.queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  private ensureUserInState(db: DbState, userId: string): User {
    let user = db.users.find((item) => item.id === userId);
    if (!user) {
      user = defaultUser(userId);
      db.users.push(user);
    } else if (!user.avatarUrl) {
      user.avatarUrl = diceBearAvatarUrl(user.id);
    }
    return user;
  }

  private playerForUser(user: User, joinedAt: number): RoomPlayer {
    return {
      userId: user.id,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      joinedAt,
    };
  }

  private propagateUserProfile(db: DbState, user: User): void {
    for (const lot of db.lots) {
      if (lot.userId !== user.id) continue;
      lot.ownerName = user.displayName;
      lot.ownerAvatarUrl = user.avatarUrl;
    }
    for (const room of db.rooms) {
      for (const player of room.players) {
        if (player.userId !== user.id) continue;
        player.displayName = user.displayName;
        player.avatarUrl = user.avatarUrl;
      }
      for (const round of room.rounds) {
        for (const submission of round.submissions) {
          if (submission.userId !== user.id) continue;
          submission.ownerName = user.displayName;
          submission.ownerAvatarUrl = user.avatarUrl;
        }
      }
    }
  }

  private nextRoomCode(db: DbState): string {
    let code = roomCode();
    while (db.rooms.some((room) => room.code === code)) {
      code = roomCode();
    }
    return code;
  }

  private cloneRoom(room: Room): Room {
    return {
      ...room,
      players: room.players.map((player) => ({ ...player })),
      rounds: room.rounds.map((round) => ({
        ...round,
        submissions: round.submissions.map((submission) => ({ ...submission })),
      })),
    };
  }
}
