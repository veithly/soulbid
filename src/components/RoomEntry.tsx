"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import PlayerProfilePanel from "@/components/PlayerProfilePanel";

export default function RoomEntry() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const createRoom = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ maxRounds: 3 }),
      });
      const data = await res.json();
      if (!res.ok || !data?.room?.code) throw new Error("create");
      router.push(`/room/${data.room.code}`);
    } catch {
      setError("房间没开起来，请再试一次。");
    } finally {
      setBusy(false);
    }
  };

  const joinRoom = () => {
    const normalized = code.replace(/[^a-z0-9]/gi, "").slice(0, 6).toUpperCase();
    if (!normalized) {
      setError("先输入房间码。");
      return;
    }
    router.push(`/room/${normalized}`);
  };

  return (
    <main className="pb-safe pt-safe mx-auto flex min-h-dvh w-full max-w-[520px] flex-col px-5 no-select">
      <header className="flex items-center justify-center gap-2">
        <img src="/art/gavel.png" alt="" className="h-7 w-auto drop-shadow" />
        <span className="text-gilt text-2xl font-bold tracking-wide">多人竞拍房</span>
      </header>

      <section className="mt-6 rounded-xl border border-gold/25 bg-black/20 p-4">
        <PlayerProfilePanel />
      </section>

      <section className="mt-8 rounded-2xl border border-gold/35 bg-black/25 p-4 shadow-xl">
        <p className="text-center text-sm text-cream/65">同一命题 · 每轮作画 · 按落槌价累计排名</p>
        <button
          onClick={() => void createRoom()}
          disabled={busy}
          className="btn-gold mt-5 flex w-full items-center justify-center rounded-2xl py-4 text-lg font-bold disabled:opacity-60"
        >
          {busy ? "正在开房…" : "创建 3 轮竞技房"}
        </button>
      </section>

      <section className="mt-5 rounded-2xl border border-gold/25 bg-black/20 p-4">
        <label className="text-xs text-gold/75" htmlFor="room-code">
          输入朋友发来的房间码
        </label>
        <div className="mt-2 flex gap-2">
          <input
            id="room-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            maxLength={6}
            placeholder="CAT123"
            className="min-w-0 flex-1 rounded-xl border border-gold/35 bg-white/10 px-3 py-3 text-center text-lg font-black tracking-[0.2em] text-cream outline-none focus:border-gold"
          />
          <button
            onClick={joinRoom}
            className="rounded-xl border border-gold/50 px-4 py-3 font-bold text-gold"
          >
            加入
          </button>
        </div>
      </section>

      {error && <p className="mt-4 text-center text-sm text-crimson">{error}</p>}
    </main>
  );
}
