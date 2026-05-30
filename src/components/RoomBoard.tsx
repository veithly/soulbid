"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PlayerProfilePanel from "@/components/PlayerProfilePanel";
import type { Room, User } from "@/lib/types";
import { currentRoomRound, roomLeaderboard } from "@/lib/room-utils";
import { formatPrice, tierColor } from "@/lib/format";

export default function RoomBoard({
  initialRoom,
  initialIsHost,
  initialIsPlayer,
}: {
  initialRoom: Room;
  initialIsHost: boolean;
  initialIsPlayer: boolean;
}) {
  const [room, setRoom] = useState(initialRoom);
  const [isHost, setIsHost] = useState(initialIsHost);
  const [isPlayer, setIsPlayer] = useState(initialIsPlayer);
  const [busy, setBusy] = useState(false);

  const round = currentRoomRound(room);
  const leaderboard = useMemo(() => roomLeaderboard(room), [room]);
  const submissions = round?.submissions ?? [];
  const shareUrl = typeof window === "undefined" ? "" : window.location.href;

  const syncProfile = useCallback((user: User) => {
    setRoom((prev) => ({
      ...prev,
      players: prev.players.map((player) =>
        player.userId === user.id
          ? { ...player, displayName: user.displayName, avatarUrl: user.avatarUrl }
          : player,
      ),
      rounds: prev.rounds.map((item) => ({
        ...item,
        submissions: item.submissions.map((submission) =>
          submission.userId === user.id
            ? {
                ...submission,
                ownerName: user.displayName,
                ownerAvatarUrl: user.avatarUrl,
              }
            : submission,
        ),
      })),
    }));
  }, []);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch(`/api/rooms/${room.code}`, { cache: "no-store" });
        const data = await res.json();
        if (!alive || !data?.room) return;
        setRoom(data.room);
        setIsHost(Boolean(data.isHost));
        setIsPlayer(Boolean(data.isPlayer));
      } catch {
        /* ignore polling misses */
      }
    };
    const timer = window.setInterval(load, 2500);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [room.code]);

  const join = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/rooms/${room.code}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join" }),
      });
      const data = await res.json();
      if (data?.room) {
        setRoom(data.room);
        setIsPlayer(true);
      }
    } finally {
      setBusy(false);
    }
  };

  const nextRound = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/rooms/${room.code}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "next" }),
      });
      const data = await res.json();
      if (data?.room) setRoom(data.room);
    } finally {
      setBusy(false);
    }
  };

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl || room.code);
    } catch {
      /* clipboard can be blocked */
    }
  };

  return (
    <main className="mx-auto min-h-dvh w-full max-w-5xl px-4 pb-10 pt-5">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gold/20 pb-4">
        <div>
          <p className="text-xs text-gold/65">房间码</p>
          <h1 className="text-gilt text-4xl font-black tracking-[0.16em]">{room.code}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void copyInvite()}
            className="rounded-full border border-gold/40 px-4 py-2 text-sm font-bold text-gold"
          >
            复制邀请
          </button>
          <Link href="/rooms" className="rounded-full border border-white/15 px-4 py-2 text-sm text-cream/75">
            换房间
          </Link>
        </div>
      </header>

      <section className="mt-5 grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="rounded-2xl border border-gold/30 bg-black/25 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-gold/70">
                第 {room.currentRound} / {room.maxRounds} 轮
              </p>
              <h2 className="mt-1 text-2xl font-black text-cream">画：{round?.prompt}</h2>
            </div>
            <span className="rounded-full border border-gold/30 px-3 py-1 text-xs text-cream/70">
              {room.players.length} 人
            </span>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {room.players.map((player) => (
              <span
                key={player.userId}
                className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2 py-1 pr-3 text-xs text-cream/75"
              >
                <img src={player.avatarUrl} alt="" className="h-6 w-6 rounded-full bg-white" />
                {player.displayName}
                {player.userId === room.hostUserId ? " · 房主" : ""}
              </span>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            {!isPlayer ? (
              <button
                onClick={() => void join()}
                disabled={busy}
                className="btn-gold rounded-2xl px-6 py-3 font-bold disabled:opacity-60"
              >
                加入本房间
              </button>
            ) : (
              <Link
                href={`/room/${room.code}/play`}
                className="btn-gold rounded-2xl px-6 py-3 font-bold"
              >
                开始本轮作画
              </Link>
            )}
            {isHost && room.currentRound < room.maxRounds && (
              <button
                onClick={() => void nextRound()}
                disabled={busy}
                className="rounded-2xl border border-gold/50 px-6 py-3 font-bold text-gold disabled:opacity-50"
              >
                开 AI 接龙下一轮
              </button>
            )}
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {submissions.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-cream/55">
                本轮还没人交卷。
              </p>
            ) : (
              submissions
                .slice()
                .sort((a, b) => b.price - a.price)
                .map((submission) => (
                  <article key={submission.userId} className="rounded-xl border border-gold/30 bg-[#0a1024] p-2">
                    <img src={submission.image} alt="" className="aspect-square w-full rounded-lg bg-white object-contain" />
                    <div className="mt-2 flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2 text-cream/70">
                        <img src={submission.ownerAvatarUrl} alt="" className="h-6 w-6 shrink-0 rounded-full bg-white" />
                        <span className="truncate">{submission.ownerName}</span>
                      </span>
                      <span className="text-gilt font-black">{formatPrice(submission.price)}</span>
                    </div>
                    <p className="mt-1 rounded-lg bg-black/20 px-2 py-1 text-[11px] text-gold/75">
                      命题：{submission.prompt}
                    </p>
                    {submission.misread && (
                      <p className="mt-1 text-[11px] text-cream/70">
                        AI 误读：{submission.misread}
                      </p>
                    )}
                    <p className="mt-1 line-clamp-2 text-xs text-cream/55">{submission.roast}</p>
                    {submission.nextPrompt && (
                      <p className="mt-1 line-clamp-1 text-[11px] text-gold/70">
                        接龙：{submission.nextPrompt}
                      </p>
                    )}
                  </article>
                ))
            )}
          </div>
        </div>

        <aside className="h-fit rounded-2xl border border-gold/30 bg-black/25 p-4">
          <PlayerProfilePanel
            onSaved={syncProfile}
            className="border-b border-white/10 pb-4"
          />
          <h2 className="text-gilt mt-4 text-center text-xl font-black">累计排行榜</h2>
          <ol className="mt-4 space-y-2">
            {leaderboard.length === 0 ? (
              <li className="text-center text-sm text-cream/50">等第一张作品落槌</li>
            ) : (
              leaderboard.map((player, index) => (
                <li key={player.userId} className="flex items-center gap-3 rounded-lg bg-white/5 px-3 py-2">
                  <span className={index === 0 ? "w-5 text-center font-black text-gold" : "w-5 text-center font-black text-cream/45"}>
                    {index + 1}
                  </span>
                  <img src={player.ownerAvatarUrl} alt="" className="h-7 w-7 rounded-full bg-white" />
                  <span className="min-w-0 flex-1 truncate text-sm text-cream/85">{player.ownerName}</span>
                  <span className="text-gilt text-sm font-black">{formatPrice(player.total)}</span>
                </li>
              ))
            )}
          </ol>

          {submissions[0] && (
            <div className="mt-5 rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-cream/60">
              <span style={{ color: tierColor(submissions[0].tier) }}>{submissions[0].tier}</span>
              <span> 是本轮最高段位参考。</span>
            </div>
          )}
        </aside>
      </section>
    </main>
  );
}
