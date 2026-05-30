"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import type { Lot } from "@/lib/types";
import { formatPrice, tierColor } from "@/lib/format";
import { buildLotTtsText, ttsCacheKey } from "@/lib/lot-voice";
import { useSoundEffects, useSoundMuted } from "@/lib/sound";

// reveal beat timings (ms from mount)
const T_SLAM = 350;
const T_PRICE = T_SLAM + 430; // gavel impact → price starts
const PRICE_DUR = 1400;
const T_ROAST = T_PRICE + PRICE_DUR; // roast after price settles

export default function LotCard({
  lot: initialLot,
  isMine = false,
}: {
  lot: Lot;
  isMine?: boolean;
}) {
  const [lot, setLot] = useState(initialLot);
  const [shownPrice, setShownPrice] = useState(0);
  const [roastChars, setRoastChars] = useState(0);
  const [slam, setSlam] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [roastOn, setRoastOn] = useState(false);
  const [muted] = useSoundMuted();
  const [netWorth, setNetWorth] = useState<number | null>(null);
  const [lotsCount, setLotsCount] = useState(0);
  const [bidding, setBidding] = useState(false);

  const mutedRef = useRef(false);
  const spokeRef = useRef(false);
  const speechRunRef = useRef(0);
  const ttsFetchAbortRef = useRef<AbortController | null>(null);
  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsObjectUrlRef = useRef<string | null>(null);
  const playSound = useSoundEffects();

  useEffect(() => {
    setLot(initialLot);
  }, [initialLot]);

  // ---- cumulative net worth (streak), counted once per lot.id ----
  useEffect(() => {
    if (!isMine) {
      setNetWorth(null);
      setLotsCount(0);
      return;
    }

    try {
      const counted = JSON.parse(
        localStorage.getItem("soulbid_counted") || "[]",
      ) as string[];
      let total = Number(localStorage.getItem("soulbid_networth") || "0");
      let n = Number(localStorage.getItem("soulbid_lots") || "0");
      if (!counted.includes(lot.id)) {
        total += lot.price;
        n += 1;
        counted.push(lot.id);
        localStorage.setItem(
          "soulbid_counted",
          JSON.stringify(counted.slice(-300)),
        );
        localStorage.setItem("soulbid_networth", String(total));
        localStorage.setItem("soulbid_lots", String(n));
      }
      setNetWorth(total);
      setLotsCount(n);
    } catch {
      /* ignore */
    }
  }, [isMine, lot.id, lot.price]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const thud = useCallback(() => {
    playSound("hammer", 0.86);
  }, [playSound]);

  // ---- reveal choreography ----
  useEffect(() => {
    const timers: number[] = [];
    timers.push(
      window.setTimeout(() => {
        setSlam(true);
        thud();
      }, T_SLAM),
    );
    timers.push(
      window.setTimeout(() => {
        setReveal(true);
        playSound("priceRoll", 0.62);
        playSound("confetti", 0.48);
        confetti({
          particleCount: 130,
          spread: 78,
          startVelocity: 42,
          origin: { y: 0.42 },
          colors: ["#19e6ff", "#ff2ca7", "#ffd53a", "#f8fbff"],
        });
      }, T_PRICE),
    );
    timers.push(window.setTimeout(() => setRoastOn(true), T_ROAST));
    return () => timers.forEach((t) => clearTimeout(t));
  }, [playSound, thud]);

  // price roller
  useEffect(() => {
    if (!reveal) return;
    const target = lot.price;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / PRICE_DUR);
      const eased = 1 - Math.pow(1 - t, 3);
      setShownPrice(target * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reveal, lot.price]);

  // typewriter roast
  useEffect(() => {
    if (!roastOn) return;
    const t = setInterval(() => {
      setRoastChars((c) => {
        if (c >= lot.roast.length) {
          clearInterval(t);
          return c;
        }
        return c + 1;
      });
    }, 55);
    return () => clearInterval(t);
  }, [roastOn, lot.roast]);

  const stopTtsAudio = useCallback(() => {
    ttsAudioRef.current?.pause();
    ttsAudioRef.current = null;
    if (ttsObjectUrlRef.current) {
      URL.revokeObjectURL(ttsObjectUrlRef.current);
      ttsObjectUrlRef.current = null;
    }
  }, []);

  const stopAllSpeech = useCallback(() => {
    speechRunRef.current += 1;
    ttsFetchAbortRef.current?.abort();
    ttsFetchAbortRef.current = null;
    stopTtsAudio();
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }, [stopTtsAudio]);

  useEffect(() => {
    spokeRef.current = false;
    return () => stopAllSpeech();
  }, [initialLot.id, stopAllSpeech]);

  const startTtsAudio = useCallback(
    async (src: string, revokeOnStop: boolean, runId: number) => {
      if (mutedRef.current || speechRunRef.current !== runId) return;
      stopTtsAudio();
      if (mutedRef.current || speechRunRef.current !== runId) return;
      const audio = new Audio(src);
      if (revokeOnStop) ttsObjectUrlRef.current = src;
      ttsAudioRef.current = audio;
      audio.onended = () => {
        if (speechRunRef.current === runId) stopTtsAudio();
      };
      audio.onerror = () => {
        if (speechRunRef.current === runId) stopTtsAudio();
      };
      await audio.play();
    },
    [stopTtsAudio],
  );

  useEffect(() => {
    mutedRef.current = muted;
    if (!muted) return;
    stopAllSpeech();
  }, [muted, stopAllSpeech]);

  const fallbackSpeak = useCallback((text: string) => {
    if (
      typeof window === "undefined" ||
      !window.speechSynthesis ||
      mutedRef.current
    )
      return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "zh-CN";
      u.rate = 1.12;
      u.pitch = 1.18;
      const voices = window.speechSynthesis.getVoices();
      const zh = voices.find((v) =>
        /zh|chinese|中文/i.test(`${v.lang}${v.name}`),
      );
      if (zh) u.voice = zh;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch {
      /* no fallback tts */
    }
  }, []);

  const speak = useCallback(() => {
    if (spokeRef.current || mutedRef.current) return;
    if (typeof window === "undefined") return;
    spokeRef.current = true;
    const runId = speechRunRef.current + 1;
    speechRunRef.current = runId;
    const text = buildLotTtsText(lot);
    void (async () => {
      try {
        const cachedAudio = sessionStorage.getItem(ttsCacheKey(lot.id));
        if (cachedAudio) {
          await startTtsAudio(cachedAudio, false, runId);
          return;
        }
        const controller = new AbortController();
        ttsFetchAbortRef.current?.abort();
        ttsFetchAbortRef.current = controller;
        const res = await fetch("/api/tts", {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });
        if (speechRunRef.current !== runId || mutedRef.current) return;
        if (!res.ok) {
          const errorPayload = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          if (errorPayload?.error === "tts key missing")
            throw new Error("tts key missing");
          console.warn(
            "TTS API failed",
            errorPayload ?? { status: res.status },
          );
          return;
        }
        const blob = await res.blob();
        if (speechRunRef.current !== runId || mutedRef.current) return;
        const objectUrl = URL.createObjectURL(blob);
        await startTtsAudio(objectUrl, true, runId);
      } catch (error) {
        if (speechRunRef.current !== runId) return;
        if (error instanceof Error && error.name === "AbortError") return;
        fallbackSpeak(text);
      } finally {
        if (speechRunRef.current === runId) ttsFetchAbortRef.current = null;
      }
    })();
  }, [
    fallbackSpeak,
    lot,
    lot.prompt,
    startTtsAudio,
  ]);

  // speak once the roast has fully typed out
  useEffect(() => {
    if (roastOn && roastChars >= lot.roast.length) speak();
  }, [roastOn, roastChars, lot.roast.length, speak]);

  const replaySpeech = () => {
    stopAllSpeech();
    spokeRef.current = false;
    speak();
  };

  useEffect(() => stopAllSpeech, [stopAllSpeech]);

  useEffect(() => {
    const stopOnPageLeave = () => stopAllSpeech();
    const stopOnHidden = () => {
      if (document.visibilityState === "hidden") stopAllSpeech();
    };
    window.addEventListener("pagehide", stopOnPageLeave);
    window.addEventListener("beforeunload", stopOnPageLeave);
    document.addEventListener("visibilitychange", stopOnHidden);
    return () => {
      window.removeEventListener("pagehide", stopOnPageLeave);
      window.removeEventListener("beforeunload", stopOnPageLeave);
      document.removeEventListener("visibilitychange", stopOnHidden);
    };
  }, [stopAllSpeech]);

  // ---- compose a shareable PNG card ----
  const buildShareBlob = useCallback(async (): Promise<Blob | null> => {
    try {
      const W = 1080;
      const H = 1350;
      const cv = document.createElement("canvas");
      cv.width = W;
      cv.height = H;
      const c = cv.getContext("2d");
      if (!c) return null;

      // arcade cabinet background
      const bg = c.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#17112d");
      bg.addColorStop(0.55, "#050711");
      bg.addColorStop(1, "#02030a");
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // neon pixel frame border
      c.strokeStyle = "#19e6ff";
      c.lineWidth = 10;
      c.strokeRect(40, 40, W - 80, H - 80);
      c.strokeStyle = "#ff2ca7";
      c.lineWidth = 4;
      c.strokeRect(58, 58, W - 116, H - 116);

      const FONT = `"Noto Sans SC","PingFang SC",sans-serif`;
      const FONT_S = `"Noto Sans SC","PingFang SC",sans-serif`;

      // header
      c.fillStyle = "#f8fbff";
      c.textAlign = "center";
      c.font = `900 46px ${FONT}`;
      c.fillText("灵魂拍卖行 · SoulBid", W / 2, 130);
      c.fillStyle = "rgba(25,230,255,0.72)";
      c.font = `400 28px ${FONT_S}`;
      c.fillText(`命题：${lot.prompt}`, W / 2, 178);
      if (lot.artistDnaTitle) {
        c.fillStyle = "rgba(255,213,58,0.92)";
        c.font = `700 30px ${FONT_S}`;
        c.fillText(lot.artistDnaTitle, W / 2, 214);
      }

      // the doodle in a white frame
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("img"));
        img.src = lot.image;
      });
      const box = 620;
      const bx = (W - box) / 2;
      const by = lot.artistDnaTitle ? 250 : 215;
      c.fillStyle = "#ffffff";
      c.fillRect(bx - 14, by - 14, box + 28, box + 28);
      c.strokeStyle = "#ffd53a";
      c.lineWidth = 6;
      c.strokeRect(bx - 14, by - 14, box + 28, box + 28);
      c.drawImage(img, bx, by, box, box);

      // price
      c.fillStyle = "rgba(248,251,255,0.7)";
      c.font = `400 30px ${FONT_S}`;
      c.fillText("落槌价", W / 2, by + box + 90);
      c.fillStyle = "#ffd53a";
      c.font = `900 110px ${FONT_S}`;
      c.fillText(formatPrice(lot.price), W / 2, by + box + 200);

      // tier
      c.fillStyle = tierColor(lot.tier);
      c.font = `700 40px ${FONT}`;
      c.fillText(`段位 · ${lot.tier}`, W / 2, by + box + 270);

      // roast (wrap)
      c.fillStyle = "rgba(248,251,255,0.92)";
      c.font = `400 38px ${FONT}`;
      const maxW = W - 220;
      const shareLine = lot.shareCardCaption || lot.roast;
      const chars = [...`“${shareLine}”`];
      let line = "";
      let y = by + box + 350;
      for (const ch of chars) {
        if (c.measureText(line + ch).width > maxW) {
          c.fillText(line, W / 2, y);
          y += 56;
          line = ch;
        } else {
          line += ch;
        }
      }
      if (line) c.fillText(line, W / 2, y);

      // footer
      c.fillStyle = "rgba(212,175,55,0.7)";
      c.font = `400 26px ${FONT_S}`;
      c.fillText("60秒 · 一幅涂鸦 · 一句毒舌落槌", W / 2, H - 80);

      return await new Promise<Blob | null>((resolve) =>
        cv.toBlob((b) => resolve(b), "image/png"),
      );
    } catch {
      return null;
    }
  }, [
    lot.image,
    lot.prompt,
    lot.price,
    lot.tier,
    lot.roast,
    lot.artistDnaTitle,
    lot.shareCardCaption,
  ]);

  const [sharing, setSharing] = useState(false);
  const share = async () => {
    playSound("cardFlip", 0.55);
    setSharing(true);
    const text = `我在「灵魂拍卖行」画了「${lot.prompt}」，AI看成「${lot.misread ?? lot.prompt}」：${lot.shareCardCaption ?? lot.roast} 落槌价 ${formatPrice(
      lot.price,
    )}！`;
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      const blob = await buildShareBlob();
      const nav = navigator as Navigator & {
        canShare?: (d: ShareData) => boolean;
      };
      if (blob) {
        const file = new File([blob], "soulbid.png", { type: "image/png" });
        if (nav.canShare?.({ files: [file] }) && navigator.share) {
          await navigator.share({ title: "灵魂拍卖行", text, files: [file] });
          return;
        }
        // fallback: download the PNG
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `soulbid-${lot.id}.png`;
        a.click();
        URL.revokeObjectURL(a.href);
        try {
          await navigator.clipboard.writeText(`${text} ${url}`);
        } catch {
          /* ignore */
        }
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: "灵魂拍卖行", text, url });
      } else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        alert("已复制分享文案，去小红书晒一下吧！");
      }
    } catch {
      /* cancelled */
    } finally {
      setSharing(false);
    }
  };

  const raise = async () => {
    if (bidding) return;
    playSound("button", 0.55);
    setBidding(true);
    try {
      const res = await fetch("/api/bid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lot.id }),
      });
      const data = await res.json();
      if (!res.ok || !data?.price) throw new Error("bid");
      setLot((current) => ({
        ...current,
        price: data.price,
        tier: data.tier,
        bidder: data.bidder,
        bids: data.bids,
        bidHistory: data.bidHistory ?? current.bidHistory,
      }));
      setReveal(true);
      setShownPrice(data.price);
      playSound("priceRoll", 0.52);
    } catch {
      /* ignore */
    } finally {
      setBidding(false);
    }
  };

  const roastDone = roastChars >= lot.roast.length;
  const bidHistory = [...(lot.bidHistory ?? [])].sort(
    (a, b) => b.createdAt - a.createdAt,
  );
  const bidTime = (value: number) =>
    new Intl.DateTimeFormat("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value));

  return (
    <main className="lot-detail-page pb-safe pt-safe no-select mx-auto flex min-h-dvh w-full max-w-[480px] flex-col items-center px-4">
      <div className="lot-detail-top-strip flex w-full items-center">
        {isMine ? (
          <div className="rounded-full border border-gold/30 bg-black/30 px-3 py-1 text-[11px] text-cream/75">
            累计身价{" "}
            <span className="text-gilt font-bold">
              {netWorth === null ? "…" : formatPrice(netWorth)}
            </span>
            <span className="text-cream/40"> · 第 {lotsCount} 次上拍</span>
          </div>
        ) : (
          <Link
            href={`/profile/${encodeURIComponent(lot.userId)}`}
            onClick={stopAllSpeech}
            className="flex items-center gap-2 rounded-full border border-gold/30 bg-black/30 px-2 py-1 pr-3 text-[11px] text-cream/75 hover:border-gold/60"
          >
            <img
              src={lot.ownerAvatarUrl}
              alt=""
              className="h-5 w-5 rounded-full bg-white"
            />
            作者 <span className="text-gilt font-bold">{lot.ownerName}</span>
          </Link>
        )}
      </div>

      {/* lot card */}
      <div
        className={`lot-detail-card relative mt-3 w-full overflow-hidden rounded-[22px] border-4 border-gold/80 bg-gradient-to-b from-[#17112d] via-[#0a1024] to-[#050711] p-3 shadow-[0_18px_50px_rgba(0,0,0,0.6)] ${
          slam ? "animate-slam" : ""
        }`}
      >
        {/* impact flash */}
        {slam && (
          <div className="animate-flash pointer-events-none absolute inset-0 z-30 bg-white" />
        )}

        {/* wax-seal certification, top-right */}
        {reveal && (
          <img
            src="/art/wax-seal.png"
            alt="鉴定章"
            className="animate-stamp absolute right-2 top-9 z-20 h-14 w-14 drop-shadow"
          />
        )}

        <div className="flex items-center justify-between px-1 pb-2 text-xs text-gold/70">
          <span>LOT · {lot.id.toUpperCase()}</span>
          <span className="max-w-[60%] truncate">
            {isMine ? "你的作品" : lot.ownerName} · {lot.prompt}
          </span>
        </div>

        {/* doodle + falling gavel */}
        <div className="lot-detail-art-frame relative overflow-hidden rounded-xl border-2 border-gold/60 bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lot.image}
            alt="拍品"
            className="lot-detail-art-image aspect-square w-full object-contain"
          />
          <img
            src="/art/gavel.png"
            alt=""
            className={`pointer-events-none absolute right-2 top-2 z-20 h-20 w-auto drop-shadow-[0_6px_10px_rgba(0,0,0,0.4)] ${
              slam ? "animate-hammer" : "opacity-0"
            }`}
          />
        </div>

        {/* hammer price */}
        <div className="mt-3 text-center">
          <span className="text-sm text-cream/60">落槌价</span>
          <div className="text-gilt text-5xl font-black tabular-nums">
            {reveal ? formatPrice(shownPrice) : "¥??"}
          </div>
        </div>

        {/* tier rosette medal */}
        <div className="mt-2 flex items-center justify-center">
          {reveal && (
            <div className="animate-stamp flex flex-col items-center">
              <img src="/art/rosette.png" alt="" className="h-20 w-20" />
              <span
                className="-mt-1 rounded-full border px-3 py-0.5 text-sm font-black"
                style={{
                  color: tierColor(lot.tier),
                  borderColor: tierColor(lot.tier),
                }}
              >
                段位 · {lot.tier}
              </span>
            </div>
          )}
        </div>

        {/* roast */}
        <p className="mt-1 min-h-[3.5rem] px-2 text-center text-base italic leading-relaxed text-cream/90">
          {roastOn ? (
            <>
              “{lot.roast.slice(0, roastChars)}
              {roastDone ? "”" : "▍"}
            </>
          ) : (
            <span className="text-cream/40">拍卖师正在酝酿点评…</span>
          )}
        </p>

        {lot.source === "fallback" && (
          <p className="mt-2 text-center text-[10px] text-cream/30">
            （拍卖师临时失联，本次为兜底点评）
          </p>
        )}

        {roastOn && (
          <div className="mt-3 flex justify-center">
            <button
              type="button"
              onClick={replaySpeech}
              disabled={muted}
              className="pixel-button-shell pixel-button-pill min-h-9 px-4 py-2 text-xs font-black text-cream disabled:opacity-40"
            >
              重播语音
            </button>
          </div>
        )}

        {(lot.misread || lot.visualRead) && (
          <div className="mt-4 border-t border-gold/20 pt-3 text-sm leading-relaxed">
            {lot.visualRead && (
              <p className="text-cream/55">
                目击记录：
                <span className="text-cream/80">{lot.visualRead}</span>
              </p>
            )}
            {lot.misread && (
              <p className="mt-1 text-gold/75">
                AI 误读：
                <span className="text-cream font-bold">{lot.misread}</span>
              </p>
            )}
          </div>
        )}

        {lot.reasoningPerformance && lot.reasoningPerformance.length > 0 && (
          <ol className="mt-3 space-y-1 border-t border-gold/20 pt-3 text-xs leading-relaxed text-cream/60">
            {lot.reasoningPerformance.map((step, index) => (
              <li key={`${step}-${index}`} className="flex gap-2">
                <span className="text-gold/70">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        )}

        {lot.debateRounds && lot.debateRounds.length > 0 && (
          <div className="mt-3 border-t border-gold/20 pt-3 text-xs leading-relaxed">
            {lot.debateRounds.map((round, index) => (
              <div key={`${round.auctioneer}-${index}`} className="py-1.5">
                <p className="text-gold">拍卖师：{round.auctioneer}</p>
                <p className="mt-1 text-cream/60">鉴定师：{round.appraiser}</p>
              </div>
            ))}
          </div>
        )}

        {(lot.provenanceStory || lot.artistDnaTitle) && (
          <div className="mt-3 border-t border-gold/20 pt-3 text-xs leading-relaxed text-cream/65">
            {lot.artistDnaTitle && (
              <p>
                艺术家 DNA：
                <span className="text-gilt font-bold">
                  {lot.artistDnaTitle}
                </span>
              </p>
            )}
            {lot.provenanceStory && (
              <p className="mt-1">{lot.provenanceStory}</p>
            )}
          </div>
        )}

        <div className="mt-3 border-t border-gold/20 pt-3 text-xs leading-relaxed">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-gilt font-bold">加价记录</p>
              <p className="text-cream/45">
                {lot.bids ? `共 ${lot.bids} 次举牌` : "还没有人举牌"}
              </p>
            </div>
            <button
              onClick={() => void raise()}
              disabled={bidding}
              className="pixel-button-shell pixel-button-toolbar flex min-h-10 items-center justify-center gap-1 px-3 py-2 font-bold text-white disabled:opacity-50"
            >
              <img src="/art/paddle.png" alt="" className="h-4 w-auto" />
              {bidding ? "加价中" : "举牌加价"}
            </button>
          </div>
          {bidHistory.length > 0 && (
            <ol className="mt-3 space-y-2">
              {bidHistory.slice(0, 8).map((bid) => (
                <li
                  key={bid.id}
                  className="grid grid-cols-[1fr_auto] gap-2 rounded-lg bg-white/5 px-3 py-2"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-cream/80">
                      {bid.bidder}
                    </span>
                    <span className="text-cream/40">
                      {bidTime(bid.createdAt)}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block text-gold">
                      +{formatPrice(bid.amount)}
                    </span>
                    <span className="text-cream/45">
                      {formatPrice(bid.toPrice)}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      {/* actions */}
      <div className="mt-5 flex w-full gap-3">
        <button
          onClick={() => void share()}
          disabled={sharing}
          className="btn-gold flex min-h-16 flex-1 items-center justify-center gap-2 px-4 py-3.5 text-lg font-bold"
        >
          {sharing ? "生成拍品卡…" : "重新生成卡片"}
        </button>
        <Link
          href={
            lot.nextPrompt
              ? `/play?prompt=${encodeURIComponent(lot.nextPrompt)}&promptId=${encodeURIComponent(`next-${lot.id}`)}`
              : "/play"
          }
          onClick={() => {
            stopAllSpeech();
            playSound("button", 0.55);
          }}
          className="pixel-button-shell pixel-button-toolbar flex min-h-16 flex-1 items-center justify-center px-4 py-3.5 text-lg font-bold text-cream"
        >
          {lot.nextPrompt ? "画 AI 接龙题" : "再来一局"}
        </Link>
      </div>

      {lot.nextPrompt && (
        <p className="mt-3 w-full text-center text-sm text-cream/55">
          下一题：<span className="text-gold">{lot.nextPrompt}</span>
        </p>
      )}

      <Link
        href="/gallery"
        onClick={() => {
          stopAllSpeech();
          playSound("button", 0.42);
        }}
        className="mt-4 text-sm text-gold/80 underline-offset-4 hover:underline"
      >
        去拍卖墙看看全场作品 →
      </Link>
    </main>
  );
}
