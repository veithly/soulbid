"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Lot } from "@/lib/types";
import { formatPrice, tierColor } from "@/lib/format";
import { useSoundEffects } from "@/lib/sound";

export default function AuctionWall() {
  const [lots, setLots] = useState<Lot[]>([]);
  const [count, setCount] = useState(0);
  const [allCount, setAllCount] = useState(0);
  const [scope, setScope] = useState<"all" | "mine">("all");
  const [loaded, setLoaded] = useState(false);
  const [bidding, setBidding] = useState<Set<string>>(new Set());
  const [flash, setFlash] = useState<Set<string>>(new Set());
  const flashTimers = useRef<Record<string, number>>({});
  const playSound = useSoundEffects();

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch(`/api/lots?scope=${scope}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!alive) return;
        setLots(data.lots ?? []);
        setCount(data.count ?? 0);
        setAllCount(data.allCount ?? data.count ?? 0);
      } catch {
        /* ignore */
      } finally {
        if (alive) setLoaded(true);
      }
    };
    load();
    const t = setInterval(load, 3000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [scope]);

  const flashOn = (id: string) => {
    setFlash((s) => new Set(s).add(id));
    window.clearTimeout(flashTimers.current[id]);
    flashTimers.current[id] = window.setTimeout(() => {
      setFlash((s) => {
        const n = new Set(s);
        n.delete(id);
        return n;
      });
    }, 700);
  };

  const raise = async (id: string) => {
    if (bidding.has(id)) return;
    playSound("button", 0.55);
    setBidding((s) => new Set(s).add(id));
    try {
      const res = await fetch("/api/bid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const d = await res.json();
      if (d?.price) {
        setLots((prev) =>
          [...prev]
            .map((l) =>
              l.id === id
                ? {
                    ...l,
                    price: d.price,
                    tier: d.tier,
                    bidder: d.bidder,
                    bids: d.bids,
                    bidHistory: d.bidHistory ?? l.bidHistory,
                  }
                : l,
            )
            .sort((a, b) => b.price - a.price),
        );
        flashOn(id);
        playSound("priceRoll", 0.46);
      }
    } catch {
      /* ignore */
    } finally {
      setBidding((s) => {
        const n = new Set(s);
        n.delete(id);
        return n;
      });
    }
  };

  return (
    <main className="auction-wall-page mx-auto w-full max-w-6xl overflow-hidden px-4 pb-10 pt-5">
      {/* header */}
      <header className="border-b border-gold/20 pb-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-center gap-2">
            <img src="/art/gavel.png" alt="" className="h-8 w-auto shrink-0" />
            <div className="min-w-0">
              <h1 className="text-gilt text-2xl font-black leading-none sm:text-3xl">
                <span className="sm:hidden">拍卖图鉴</span>
                <span className="hidden sm:inline">今日拍卖图鉴 · 实时落槌榜</span>
              </h1>
              <p className="mt-1 max-w-[18rem] text-xs leading-snug text-cream/60 sm:max-w-none">
                点「举牌加价」给喜欢的拍品抬价 · 全场实时竞价
              </p>
            </div>
          </div>
          <Link
            href="/play"
            onClick={() => playSound("button", 0.55)}
            className="btn-gold hidden shrink-0 px-4 py-2 text-sm font-bold sm:block sm:min-h-11 sm:px-5"
          >
            开始绘制
          </Link>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          <div className="flex overflow-hidden rounded-full border border-gold/30 bg-black/30 p-0.5">
            <button
              onClick={() => {
                setScope("all");
                playSound("button", 0.42);
              }}
              className={`px-4 py-1 font-black ${
                scope === "all"
                  ? "pixel-button-shell pixel-button-pill text-white"
                  : "text-cream/70"
              }`}
            >
              全场
            </button>
            <button
              onClick={() => {
                setScope("mine");
                playSound("button", 0.42);
              }}
              className={`px-4 py-1 font-black ${
                scope === "mine"
                  ? "pixel-button-shell pixel-button-pill text-white"
                  : "text-cream/70"
              }`}
            >
              我的
            </button>
          </div>
          <span className="flex items-center gap-1.5 rounded-full border border-gold/30 bg-black/30 px-3 py-1 text-cream/80">
            <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-crimson" />
            {scope === "mine" ? count : allCount} 件拍品
          </span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm sm:flex sm:flex-wrap sm:text-left">
          <Link
            href="/play"
            onClick={() => playSound("button", 0.55)}
            className="rounded-full border border-gold/30 bg-black/30 px-3 py-2 font-bold text-gold sm:hidden"
          >
            开始绘制
          </Link>
          <Link
            href="/profile"
            className="rounded-full border border-gold/30 bg-black/30 px-3 py-2 font-bold text-gold sm:px-3 sm:py-1"
          >
            我的档案
          </Link>
          <Link
            href="/rooms"
            onClick={() => playSound("button", 0.55)}
            className="rounded-full border border-gold/30 bg-black/30 px-3 py-2 font-bold text-gold sm:px-3 sm:py-1"
          >
            游戏/房间
          </Link>
        </div>
      </header>

      {loaded && lots.length === 0 && (
        <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
          <img src="/art/mascot-cat.png" alt="" className="w-36" />
          <p className="text-gilt text-xl font-bold">
            {scope === "mine" ? "你还没有上拍作品" : "拍卖墙空空如也"}
          </p>
          <p className="text-sm text-cream/60">
            {scope === "mine"
              ? "这个浏览器下的作品会出现在这里。"
              : "还没有拍品，快去画第一张惊世之作！"}
          </p>
          <Link
            href="/play"
            onClick={() => playSound("button", 0.55)}
            className="btn-gold min-h-14 px-7 py-4 font-bold"
          >
            开始绘制
          </Link>
        </div>
      )}

      {lots.length > 0 && (
        <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_320px]">
          {/* wall */}
          <div className="auction-lot-grid grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {lots.map((lot) => (
              <div
                key={lot.id}
                className={`auction-lot-card min-w-0 overflow-hidden rounded-xl border-2 bg-[#0a1024] p-1.5 shadow-lg transition-colors ${
                  flash.has(lot.id) ? "border-gold" : "border-gold/50"
                }`}
              >
                <Link href={`/lot/${lot.id}`} className="block">
                  <img
                    src={lot.image}
                    alt={lot.prompt}
                    className="auction-lot-image w-full rounded-md bg-white object-contain"
                  />
                </Link>
                <div className="auction-lot-summary flex items-center justify-between gap-2 px-1 pt-1.5 text-xs">
                  <Link
                    href={`/profile/${encodeURIComponent(lot.userId)}`}
                    className="flex min-w-0 items-center gap-1.5 text-cream/60 hover:text-gold"
                  >
                    <img
                      src={lot.ownerAvatarUrl}
                      alt=""
                      className="h-5 w-5 shrink-0 rounded-full bg-white"
                    />
                    <span className="truncate">{lot.ownerName}</span>
                  </Link>
                  <span
                    className={`auction-lot-price text-gilt max-w-[46%] shrink-0 overflow-hidden text-ellipsis whitespace-nowrap text-right font-bold tabular-nums transition-transform ${
                      flash.has(lot.id) ? "scale-125" : ""
                    }`}
                  >
                    {formatPrice(lot.price)}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 px-1 text-[11px] leading-snug text-gold/70">
                  命题：{lot.prompt}
                </p>
                {lot.misread && (
                  <p className="mt-0.5 line-clamp-2 px-1 text-[11px] leading-snug text-cream/55">
                    AI 误读：{lot.misread}
                  </p>
                )}
                <div className="auction-lot-actions mt-1.5 flex items-center justify-between px-1 text-[11px] text-cream/45">
                  <Link
                    href={`/lot/${lot.id}`}
                    className="text-gold/80 hover:text-gold"
                  >
                    查看详情
                  </Link>
                  <span className="shrink-0">{lot.bids ? `${lot.bids} 次加价` : "暂无加价"}</span>
                </div>
                <button
                  onClick={() => void raise(lot.id)}
                  disabled={bidding.has(lot.id)}
                  className="auction-bid-button pixel-button-shell pixel-button-toolbar mt-1.5 flex min-h-10 w-full items-center justify-center gap-1 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  <img src="/art/paddle.png" alt="" className="h-4 w-auto" />
                  举牌加价
                  {lot.bids ? (
                    <span className="text-cream/50">×{lot.bids}</span>
                  ) : null}
                </button>
              </div>
            ))}
          </div>

          {/* leaderboard */}
          <aside className="auction-leaderboard h-fit max-w-full overflow-hidden rounded-2xl border border-gold/30 bg-black/30 p-4">
            <h2 className="text-gilt mb-3 text-center text-lg font-bold">
              落槌价排行榜
            </h2>
            <ol className="space-y-2">
              {lots.slice(0, 10).map((lot, i) => (
                <li
                  key={lot.id}
                  className="auction-leaderboard-row rounded-lg bg-white/5 px-3 py-2"
                >
                  <span
                    className={`auction-leaderboard-rank w-5 text-center font-black ${
                      i === 0 ? "text-gold" : "text-cream/50"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <img
                    src={lot.ownerAvatarUrl}
                    alt=""
                    className="auction-leaderboard-avatar h-7 w-7 rounded-full bg-white"
                  />
                  <span className="auction-leaderboard-player min-w-0 text-sm text-cream/90">
                    <Link
                      href={`/profile/${encodeURIComponent(lot.userId)}`}
                      className="block truncate hover:text-gold"
                    >
                      {lot.ownerName}
                    </Link>
                    <span
                      className="auction-leaderboard-tier block truncate text-[10px]"
                      style={{ color: tierColor(lot.tier) }}
                    >
                      {lot.tier}
                    </span>
                  </span>
                  <span className="auction-leaderboard-price text-gilt text-sm font-bold tabular-nums">
                    {formatPrice(lot.price)}
                  </span>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      )}
    </main>
  );
}
