import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { SoulBidDb } from "../src/lib/db.ts";
import {
  diceBearAvatarUrl,
  displayNameForUser,
  resolveVisitorSession,
} from "../src/lib/identity.ts";
import { sampleStrokeDabs } from "../src/lib/brush.ts";
import { SoulBidKvStore } from "../src/lib/kv-store.ts";
import { buildMimoTtsRequest, extractMimoAudio, resolveMimoTtsConfig } from "../src/lib/tts.ts";
import {
  normalizeSoulBidPayload,
  stripPerformanceCues,
  tierByHammerPrice,
} from "../src/lib/appraise.ts";
import { buildLotTtsText, ttsCacheKey } from "../src/lib/lot-voice.ts";
import {
  fallbackGeneratedPrompt,
  isDrawablePrompt,
  normalizeDrawingPromptText,
  PROMPTS,
  promptFromText,
} from "../src/lib/prompts.ts";

const baseLot = {
  promptId: "p-cat",
  prompt: "一只正在加班的猫",
  image: "data:image/png;base64,abc",
  roast: "这张图很有灵魂。",
  price: 8888,
  tier: "抽象新秀",
  bidder: "举牌人",
  source: "fallback" as const,
  visualRead: "画面中有一只猫和一台电脑。",
  misread: "一只正在审计宇宙报销单的猫",
  reasoningPerformance: ["扫描线条", "定位主体", "误读动机", "宣布结论"],
  debateRounds: [
    { auctioneer: "各位，这是猫科资本主义的终极显影！", appraiser: "...这猫像被报表压扁了。" },
    { auctioneer: "线条越歪，越接近真理！", appraiser: "我建议真理先报警。" },
    { auctioneer: "成交！让这只猫统治账本！", appraiser: "随便吧。反正账本也救不回来了。" },
  ],
  provenanceStory: "这件作品出土于第七码农场，被认为是猫族反加班运动的早期图腾。",
  artistDnaTitle: "键盘猫灾难现实主义者",
  restorationPrompt: "A master oil painting of a cat working overtime at a glowing laptop, dramatic light.",
  nextPrompt: "请画出：一只正在审计宇宙报销单的猫",
  shareCardCaption: "我的猫审计了宇宙",
};

test("file database persists users and supports owner-scoped lot views", async () => {
  const dir = await mkdtemp(join(tmpdir(), "soulbid-db-"));
  const file = join(dir, "db.json");

  try {
    const db = new SoulBidDb(file);
    const alice = await db.ensureUser("visitor-alice");
    const bob = await db.ensureUser("visitor-bob");

    const aliceLot = await db.addLot({ ...baseLot, ownerId: alice.id });
    const bobLot = await db.addLot({
      ...baseLot,
      promptId: "p-dog",
      prompt: "一只正在竞标的狗",
      ownerId: bob.id,
    });

    assert.equal((await db.listLots()).length, 2);
    assert.deepEqual(
      (await db.listLots({ ownerId: alice.id })).map((lot) => lot.id),
      [aliceLot.id],
    );
    assert.equal((await db.getLot(aliceLot.id))?.ownerName, alice.displayName);

    const reopened = new SoulBidDb(file);
    assert.deepEqual(
      (await reopened.listLots({ ownerId: bob.id })).map((lot) => lot.id),
      [bobLot.id],
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("visitor sessions reuse a browser cookie and create a new user without one", () => {
  const first = resolveVisitorSession("", () => "visitor-fixed");
  assert.equal(first.userId, "visitor-fixed");
  assert.equal(first.shouldSetCookie, true);
  assert.match(first.cookieValue, /^soulbid_visitor=visitor-fixed;/);

  const second = resolveVisitorSession(
    "theme=dark; soulbid_visitor=visitor-existing; other=1",
    () => "visitor-new",
  );
  assert.equal(second.userId, "visitor-existing");
  assert.equal(second.shouldSetCookie, false);
});

test("default users get abstract names and deterministic dicebear avatars", () => {
  const name = displayNameForUser("visitor-abstract-0001");
  const avatar = diceBearAvatarUrl("visitor-abstract-0001");

  assert.match(name, /^(虚空鉴藏员|赛博落槌手|量子涂鸦体|乱码策展人|反向达芬奇|野生估价师)/);
  assert.equal(avatar, diceBearAvatarUrl("visitor-abstract-0001"));
  assert.match(avatar, /^https:\/\/api\.dicebear\.com\/10\.x\/bottts\/svg\?seed=/);
});

test("users can customize display name while keeping avatar identity", async () => {
  const dir = await mkdtemp(join(tmpdir(), "soulbid-profile-"));
  const file = join(dir, "db.json");

  try {
    const db = new SoulBidDb(file);
    const user = await db.ensureUser("visitor-profile");
    const updated = await db.updateUserProfile(user.id, { displayName: "抽象派一号" });
    assert.equal(updated?.displayName, "抽象派一号");
    assert.equal(updated?.avatarUrl, user.avatarUrl);

    const room = await db.createRoom({
      code: "NAME42",
      hostUserId: user.id,
      promptId: "p-cat",
      prompt: "一只正在开会的猫",
    });
    assert.equal(room.players[0].displayName, "抽象派一号");
    assert.equal(room.players[0].avatarUrl, user.avatarUrl);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("lot bidding records price changes and bidder history", async () => {
  const dir = await mkdtemp(join(tmpdir(), "soulbid-bids-"));
  const file = join(dir, "db.json");

  try {
    const db = new SoulBidDb(file);
    const user = await db.ensureUser("visitor-bidder");
    const lot = await db.addLot({ ...baseLot, ownerId: user.id });
    const raised = await db.bumpLot(lot.id, { bidRatio: 0.25, bidder: "算盘老板" });

    assert.equal(raised?.price, 11110);
    assert.equal(raised?.bids, 1);
    assert.equal(raised?.bidHistory?.length, 1);
    assert.equal(raised?.bidHistory?.[0].bidder, "算盘老板");
    assert.equal(raised?.bidHistory?.[0].amount, 2222);
    assert.equal(raised?.bidHistory?.[0].fromPrice, 8888);
    assert.equal(raised?.bidHistory?.[0].toPrice, 11110);
    assert.equal((await db.getUser(user.id))?.displayName, user.displayName);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("cloudflare kv store persists owner-scoped lots", async () => {
  const memory = new Map<string, string>();
  const kv = {
    async get(key: string) {
      return memory.get(key) ?? null;
    },
    async put(key: string, value: string) {
      memory.set(key, value);
    },
  };
  const store = new SoulBidKvStore(kv);
  const user = await store.ensureUser("visitor-cloudflare");

  const lot = await store.addLot({ ...baseLot, ownerId: user.id });
  const reloaded = new SoulBidKvStore(kv);

  assert.equal((await reloaded.getLot(lot.id))?.ownerName, user.displayName);
  assert.deepEqual(
    (await reloaded.listLots({ ownerId: user.id })).map((item) => item.id),
    [lot.id],
  );
});

test("rooms isolate players and advance competition rounds", async () => {
  const dir = await mkdtemp(join(tmpdir(), "soulbid-rooms-"));
  const file = join(dir, "db.json");

  try {
    const db = new SoulBidDb(file);
    const host = await db.ensureUser("visitor-host");
    const challenger = await db.ensureUser("visitor-challenger");
    const room = await db.createRoom({
      code: "CAT123",
      hostUserId: host.id,
      promptId: "p-cat",
      prompt: "一只正在开会的猫",
      maxRounds: 3,
    });

    assert.equal(room.code, "CAT123");
    assert.deepEqual(room.players.map((player) => player.userId), [host.id]);
    assert.equal(room.rounds[0].roundNo, 1);

    const joined = await db.joinRoom("cat123", challenger.id);
    assert.deepEqual(
      joined?.players.map((player) => player.userId),
      [host.id, challenger.id],
    );

    const lot = await db.addLot({ ...baseLot, ownerId: challenger.id });
    const submitted = await db.submitRoomLot("CAT123", lot);
    assert.equal(submitted?.rounds[0].submissions[0].lotId, lot.id);
    assert.equal(submitted?.rounds[0].submissions[0].ownerName, challenger.displayName);
    assert.equal(submitted?.rounds[0].submissions[0].prompt, lot.prompt);
    assert.equal(
      submitted?.rounds[0].submissions[0].nextPrompt,
      "请画出：一只正在审计宇宙报销单的猫",
    );

    const next = await db.advanceRoomRound("CAT123", host.id, {
      promptId: "p-dog",
      prompt: "一只正在竞标的狗",
    });
    assert.equal(next?.currentRound, 2);
    assert.equal(next?.rounds[1].prompt, "一只正在竞标的狗");

    const rejected = await db.advanceRoomRound("CAT123", challenger.id, {
      promptId: "p-fox",
      prompt: "一只路过的狐狸",
    });
    assert.equal(rejected, undefined);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("mimo tts request uses assistant text and abstract auction style instruction", () => {
  const request = buildMimoTtsRequest({
    text: "镇馆之宝！这张猫像被资本市场亲了一口。落槌价，88万元。",
    voice: "苏打",
  });

  assert.equal(request.model, "mimo-v2.5-tts");
  assert.deepEqual(request.audio, { format: "wav", voice: "苏打" });
  assert.equal(request.messages[1].role, "assistant");
  assert.match(request.messages[0].content, /荒诞|阴阳怪气|拍卖师/);
});

test("mimo tts config uses the official endpoint and requires a dedicated tts key", () => {
  const config = resolveMimoTtsConfig({});

  assert.equal(config.apiKey, undefined);
  assert.equal(config.baseUrl, "https://api.xiaomimimo.com/v1");
  assert.equal(config.model, "mimo-v2.5-tts");
  assert.equal(config.voice, "苏打");
});

test("mimo tts config prefers dedicated tts credentials when present", () => {
  const config = resolveMimoTtsConfig({
    MIMO_TTS_API_KEY: "tts-key",
    MIMO_TTS_BASE_URL: "https://tts.example/v1",
    MIMO_TTS_MODEL: "custom-tts",
    MIMO_TTS_VOICE: "voice",
  });

  assert.equal(config.apiKey, "tts-key");
  assert.equal(config.baseUrl, "https://tts.example/v1");
  assert.equal(config.model, "custom-tts");
  assert.equal(config.voice, "voice");
});

test("appraisal display strips bracketed performance cues from generated roasts", () => {
  assert.equal(
    stripPerformanceCues("（啧）这只猫像被预算追着跑（敲槌）但还挺有魂。"),
    "这只猫像被预算追着跑但还挺有魂。",
  );
  assert.equal(stripPerformanceCues("(停顿)线条很野，像会议纪要成精。"), "线条很野，像会议纪要成精。");
});

test("appraisal normalizes SoulBid engine JSON into full game flow fields", () => {
  const normalized = normalizeSoulBidPayload(
    {
      visual_read: "画面中央有一个不规则圆形，上方有几个僵硬火柴人。",
      misread: "三只站在巨型鸡蛋上准备起飞的外星蚊子",
      reasoning_performance: ["扫描椭圆体", "发现细长结构", "排除人类", "结论：外星蚊子集结"],
      debate_rounds: [
        { auctioneer: "各位，请看这枚宇宙级鸡蛋！", appraiser: "...我只看到一个失败的圆。" },
        { auctioneer: "瘪得如此自信，这是反月球宣言！", appraiser: "这不是宣言，是手抖。" },
        { auctioneer: "成交！让蚊子飞向星辰大海！", appraiser: "随便吧。我已经放弃人类了。" },
      ],
      hammer_price: 12000000,
      rarity_tier: "D · 垃圾分类未遂",
      provenance_story: "此作品于3021年月球背面被发现。外星馆长称其为早餐文明残片。",
      artist_dna_title: "宇宙节肢动物画派创始人",
      restoration_prompt: "A grand oil painting of elderly ladies dancing on the moon, renaissance style.",
      next_prompt_from_misread: "请画出：三只站在巨型鸡蛋上准备起飞的外星蚊子",
      share_card_caption: "我的蚊子值1200万",
    },
    "在月球上跳广场舞的大妈",
    "ai",
  );

  assert.equal(normalized.price, 12000000);
  assert.equal(normalized.tier, "S · 博物馆级·不可理喻");
  assert.equal(normalized.roast, "随便吧。我已经放弃人类了。");
  assert.equal(normalized.reasoningPerformance.length, 4);
  assert.equal(normalized.debateRounds.length, 3);
  assert.equal(normalized.artistDnaTitle, "宇宙节肢动物画派创始人");
  assert.equal(normalized.nextPrompt, "请画出：三只站在巨型鸡蛋上准备起飞的外星蚊子");
  assert.equal(tierByHammerPrice(99999999), "SSR · 宇宙级·人类之耻即人类之光");
});

test("appraisal normalization keeps legacy roast-only model replies compatible", () => {
  const normalized = normalizeSoulBidPayload(
    {
      roast: "旧版点评应该被保留。",
      price: 8888,
    },
    "一只正在加班的猫",
    "ai",
  );

  assert.equal(normalized.roast, "旧版点评应该被保留。");
  assert.equal(normalized.price, 8888);
  assert.equal(normalized.tier, "C · 冰箱贴级");
});

test("appraisal price normalization remaps repeated extreme caps into varied non-extreme prices", () => {
  const first = normalizeSoulBidPayload(
    {
      visual_read: "黑色方块",
      misread: "猫主席在黑洞会议室里宣布废除周报",
      debate_rounds: [
        { auctioneer: "黑洞开会也能成交！", appraiser: "这是关灯。" },
        { auctioneer: "虚无正在竞价！", appraiser: "虚无不刷卡。" },
        { auctioneer: "落槌！宇宙鼓掌！", appraiser: "别把黑屏说成艺术。" },
      ],
      hammer_price: 99999999,
    },
    "一只正在开会的猫",
    "ai",
  );
  const second = normalizeSoulBidPayload(
    {
      visual_read: "几条粉色线",
      misread: "章鱼会计在月球茶水间审核奶茶发票",
      debate_rounds: [
        { auctioneer: "章鱼的发票也能上拍！", appraiser: "线条像逃跑。" },
        { auctioneer: "月球财务部举牌！", appraiser: "账目先别信。" },
        { auctioneer: "成交！奶茶发票封神！", appraiser: "这价格别太离谱。" },
      ],
      hammer_price: 99999999,
    },
    "一只正在加班的狗",
    "ai",
  );

  assert.notEqual(first.price, 99999999);
  assert.notEqual(second.price, 99999999);
  assert.ok(first.price < 50_000_000);
  assert.ok(second.price < 50_000_000);
  assert.notEqual(first.price, second.price);
  assert.equal(first.tier, tierByHammerPrice(first.price));
});

test("lot tts text stays short and cache key is lot-scoped", () => {
  const text = buildLotTtsText({
    id: "lot-voice",
    prompt: "一只正在开会的猫，但是会议桌上有很多非常复杂的宇宙报销单和外星董事会成员",
    tier: "S · 博物馆级·不可理喻",
    misread: "猫主席在黑洞会议室里宣布废除周报并让所有同事改写宇宙日报",
    roast: "这张画像一份被打印机吐出来三次又塞回去的会议纪要，线条已经开始申请劳动仲裁。",
    shareCardCaption: "猫主席关灯开会",
    price: 12345678,
  });

  assert.ok(text.length <= 90);
  assert.match(text, /落槌/);
  assert.match(text, /猫主席关灯开会/);
  assert.doesNotMatch(text, /非常复杂的宇宙报销单/);
  assert.equal(ttsCacheKey("lot-voice"), "soulbid_tts_lot-voice");
});

test("curated and fallback prompts stay simple enough for 60-second doodles", () => {
  const generated = fallbackGeneratedPrompt({
    seed: 7,
    history: ["戴墨镜的香蕉", "喝奶茶的恐龙"],
    inspiration: "宇宙报销单",
  });

  for (const prompt of [...PROMPTS, generated]) {
    assert.ok(prompt.text.length <= 18, prompt.text);
    assert.equal(isDrawablePrompt(prompt.text), true, prompt.text);
  }
  assert.doesNotMatch(generated.text, /宇宙|报销|KPI|绩效|赛博|外星|时间管理局/);
});

test("prompt helpers accept AI wording and fallback outside the static prompt loop", () => {
  const fromMisread = promptFromText("请画出：三只站在巨型鸡蛋上准备起飞的外星蚊子", "misread-1");
  assert.equal(fromMisread.id, "misread-1");
  assert.equal(isDrawablePrompt(fromMisread.text), true);
  assert.doesNotMatch(fromMisread.text, /外星|宇宙|报销/);

  const fallback = fallbackGeneratedPrompt({
    seed: 7,
    history: ["戴墨镜的香蕉", "三只站在巨型鸡蛋上准备起飞的外星蚊子"],
    inspiration: "宇宙报销单",
  });
  assert.match(fallback.id, /^ai-fallback-/);
  assert.doesNotMatch(fallback.text, /^请画出[:：]/);
  assert.notEqual(fallback.text, "戴墨镜的香蕉");
  assert.equal(isDrawablePrompt(fallback.text), true);
});

test("prompt normalization preserves meaningful spaces for mixed-language ideas", () => {
  assert.equal(
    normalizeDrawingPromptText("请画出：cosmic expense report 在月球报销"),
    "cosmic expense report在月球报销",
  );
  const fromMisread = promptFromText("请画出：cosmic expense report 在月球报销");
  assert.equal(isDrawablePrompt(fromMisread.text), true);
});

test("mimo tts audio extraction decodes chat completion audio data", () => {
  const payload = {
    choices: [
      {
        message: {
          audio: {
            data: Buffer.from("RIFF_TEST").toString("base64"),
          },
        },
      },
    ],
  };

  const audio = extractMimoAudio(payload);
  assert.equal(audio?.mimeType, "audio/wav");
  assert.equal(audio?.bytes.toString("utf8"), "RIFF_TEST");
});

test("brush sampling creates real continuous dabs instead of one straight segment", () => {
  const dabs = sampleStrokeDabs(
    { x: 10, y: 20, pressure: 0.4 },
    { x: 110, y: 20, pressure: 1 },
    { color: "#111111", size: 20 },
  );

  assert.ok(dabs.length >= 8);
  assert.deepEqual(dabs[0], {
    x: 10,
    y: 20,
    radius: 4,
    color: "#111111",
    alpha: 0.62,
  });
  assert.ok(dabs.at(-1)!.radius > dabs[0].radius);
  assert.equal(dabs.every((dab) => dab.y === 20), true);
});
