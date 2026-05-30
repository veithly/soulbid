"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "@/lib/types";

export default function PlayerProfilePanel({
  onSaved,
  className = "",
}: {
  onSaved?: (user: User) => void;
  className?: string;
}) {
  const [name, setName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/profile", { cache: "no-store" });
        const data = await res.json();
        if (!alive || !data?.user) return;
        setName(data.user.displayName);
        setAvatarUrl(data.user.avatarUrl);
        onSaved?.(data.user);
      } catch {
        /* profile can load on the next interaction */
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, [onSaved]);

  const save = async () => {
    setBusy(true);
    setStatus("");
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: name }),
      });
      const data = await res.json();
      if (!res.ok || !data?.user) throw new Error("profile");
      setName(data.user.displayName);
      setAvatarUrl(data.user.avatarUrl);
      setStatus("已保存");
      onSaved?.(data.user);
    } catch {
      setStatus("保存失败");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={className}>
      <div className="flex items-center gap-3">
        {avatarUrl && (
          <img
            src={avatarUrl}
            alt=""
            className="h-12 w-12 shrink-0 rounded-full border border-gold/35 bg-white"
          />
        )}
        <div className="min-w-0 flex-1">
          <label htmlFor="player-name" className="text-xs text-gold/75">
            玩家名
          </label>
          <div className="mt-1 flex gap-2">
            <input
              id="player-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={18}
              className="min-w-0 flex-1 rounded-xl border border-gold/30 bg-white/10 px-3 py-2 text-sm font-bold text-cream outline-none focus:border-gold"
            />
            <button
              onClick={() => void save()}
              disabled={busy}
              className="rounded-xl border border-gold/50 px-3 py-2 text-sm font-bold text-gold disabled:opacity-50"
            >
              {busy ? "保存中" : "保存"}
            </button>
          </div>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-end gap-3 text-xs">
        <Link href="/profile" className="text-gold/75 hover:text-gold">
          查看我的详情
        </Link>
        {status && <p className="text-cream/50">{status}</p>}
      </div>
    </section>
  );
}
