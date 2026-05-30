"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import SoundLink from "@/components/SoundLink";
import { useSoundEffects } from "@/lib/sound";

export default function HomeStartPanel({ playHref }: { playHref: string }) {
  const router = useRouter();
  const playSound = useSoundEffects();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const createRoom = async () => {
    if (busy) return;
    playSound("button", 0.55);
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

  const joinRoom = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    playSound("button", 0.45);
    const normalized = code.replace(/[^a-z0-9]/gi, "").slice(0, 6).toUpperCase();
    if (!normalized) {
      setError("先输入房间码。");
      return;
    }
    router.push(`/room/${normalized}`);
  };

  return (
    <nav className="arcade-actions" aria-label="主要入口">
      <SoundLink href={playHref} className="arcade-button arcade-button-primary">
        <img src="/art/gavel.png" alt="" />
        <span>开始绘制</span>
        <span className="arcade-button-arrow" />
      </SoundLink>

      <button
        type="button"
        onClick={() => void createRoom()}
        disabled={busy}
        className="arcade-button arcade-button-secondary"
      >
        <span className="arcade-players-icon">
          <i />
          <i />
        </span>
        <span>{busy ? "创建中" : "开始游戏"}</span>
        <span className="arcade-button-arrow" />
      </button>

      <form className="arcade-room-join" onSubmit={joinRoom}>
        <label htmlFor="home-room-code">加入房间</label>
        <div>
          <input
            id="home-room-code"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            maxLength={6}
            placeholder="CAT123"
            aria-label="房间码"
          />
          <button type="submit">加入</button>
        </div>
        {error && <p>{error}</p>}
      </form>
    </nav>
  );
}
