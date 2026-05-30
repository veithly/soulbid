"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import BgmScene from "@/components/BgmScene";
import { sampleStrokeDabs, type BrushDab, type StrokePoint } from "@/lib/brush";
import { buildLotTtsText, ttsCacheKey } from "@/lib/lot-voice";
import { fallbackGeneratedPrompt, type Prompt } from "@/lib/prompts";
import { useSoundEffects } from "@/lib/sound";

const DURATION = 60; // seconds
const COLORS = ["#111111", "#ff365d", "#19e6ff", "#37d96f", "#ff2ca7"];
const SIZES = [4, 9, 18, 30];

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("tts read failed"));
    reader.readAsDataURL(blob);
  });
}

async function cacheGeneratedTts(lotId: string, text: string) {
  const res = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) throw new Error("tts");
  const dataUrl = await blobToDataUrl(await res.blob());
  try {
    sessionStorage.setItem(ttsCacheKey(lotId), dataUrl);
  } catch {
    /* ignore cache quota; the result page can still request TTS */
  }
}

export default function DrawArena({
  pool,
  initialIndex,
  lotNo,
  roomCode,
}: {
  pool: Prompt[];
  initialIndex: number;
  lotNo: string;
  roomCode?: string;
}) {
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const drawing = useRef(false);
  const lastPoint = useRef<StrokePoint | null>(null);
  const undoStack = useRef<ImageData[]>([]);

  const firstPrompt = pool[initialIndex % pool.length] ?? pool[0];
  const [currentPrompt, setCurrentPrompt] = useState(firstPrompt);
  const { id: promptId, text: prompt } = currentPrompt;
  const [promptHistory, setPromptHistory] = useState([firstPrompt.text]);
  const [promptLoading, setPromptLoading] = useState(false);
  const [touched, setTouched] = useState(false);
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(SIZES[1]);
  const [left, setLeft] = useState(DURATION);
  const [submitting, setSubmitting] = useState(false);
  const submittedRef = useRef(false);
  const playSound = useSoundEffects();

  // ---- setup canvas (DPR-aware, white paper) ----
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, rect.width, rect.height);
    ctxRef.current = ctx;
  }, []);

  // ---- countdown ----
  useEffect(() => {
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);

  const pos = (e: React.PointerEvent) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      pressure: e.pressure > 0 ? e.pressure : 0.7,
    };
  };

  const paintDab = (ctx: CanvasRenderingContext2D, dab: BrushDab) => {
    ctx.save();
    ctx.globalAlpha = dab.alpha;
    ctx.fillStyle = dab.color;
    ctx.beginPath();
    ctx.arc(dab.x, dab.y, dab.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const snapshot = () => {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!canvas || !ctx) return;
    try {
      undoStack.current.push(
        ctx.getImageData(0, 0, canvas.width, canvas.height),
      );
      if (undoStack.current.length > 25) undoStack.current.shift();
    } catch {
      /* ignore */
    }
  };

  const onDown = (e: React.PointerEvent) => {
    if (submitting) return;
    const ctx = ctxRef.current;
    if (!ctx) return;
    snapshot();
    if (!touched) setTouched(true);
    drawing.current = true;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const point = pos(e);
    lastPoint.current = point;
    for (const dab of sampleStrokeDabs(point, point, { color, size })) {
      paintDab(ctx, dab);
    }
  };

  const onMove = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    const ctx = ctxRef.current;
    if (!ctx) return;
    const next = pos(e);
    const prev = lastPoint.current ?? next;
    for (const dab of sampleStrokeDabs(prev, next, { color, size })) {
      paintDab(ctx, dab);
    }
    lastPoint.current = next;
  };

  const onUp = () => {
    drawing.current = false;
    lastPoint.current = null;
  };

  const undo = () => {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!canvas || !ctx) return;
    playSound("button", 0.45);
    const prev = undoStack.current.pop();
    if (prev) ctx.putImageData(prev, 0, 0);
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!canvas || !ctx) return;
    playSound("button", 0.45);
    snapshot();
    const rect = canvas.getBoundingClientRect();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, rect.width, rect.height);
  };

  const resetCanvasForPrompt = () => {
    setLeft(DURATION);
    undoStack.current = [];
    setTouched(false);
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (canvas && ctx) {
      const rect = canvas.getBoundingClientRect();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, rect.width, rect.height);
    }
  };

  // Ask the server for a fresh AI prompt; rooms keep the host-assigned prompt locked.
  const reroll = async () => {
    if (roomCode || submitting || touched || promptLoading) return;
    playSound("button", 0.55);
    setPromptLoading(true);
    try {
      const res = await fetch("/api/prompts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ history: promptHistory, inspiration: prompt }),
      });
      const data = await res.json();
      const next = data?.prompt?.text
        ? (data.prompt as Prompt)
        : fallbackGeneratedPrompt({
            history: promptHistory,
            inspiration: prompt,
          });
      setCurrentPrompt(next);
      setPromptHistory((items) => [...items.slice(-8), next.text]);
      resetCanvasForPrompt();
      playSound("promptReveal", 0.62);
    } catch {
      const next = fallbackGeneratedPrompt({
        history: promptHistory,
        inspiration: prompt,
      });
      setCurrentPrompt(next);
      setPromptHistory((items) => [...items.slice(-8), next.text]);
      resetCanvasForPrompt();
      playSound("promptReveal", 0.62);
    } finally {
      setPromptLoading(false);
    }
  };

  // ---- export downscaled PNG + submit to appraisal ----
  const submit = useCallback(async () => {
    if (submittedRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    submittedRef.current = true;
    playSound("hammer", 0.78);
    setSubmitting(true);

    const maxDim = 768;
    const scale = Math.min(1, maxDim / Math.max(canvas.width, canvas.height));
    const out = document.createElement("canvas");
    out.width = Math.round(canvas.width * scale);
    out.height = Math.round(canvas.height * scale);
    const octx = out.getContext("2d")!;
    octx.fillStyle = "#ffffff";
    octx.fillRect(0, 0, out.width, out.height);
    octx.drawImage(canvas, 0, 0, out.width, out.height);
    const image = out.toDataURL("image/png");

    try {
      const res = await fetch("/api/appraise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, promptId, image, roomCode }),
      });
      const data = await res.json();
      if (data?.id) {
        if (!data.roomCode) {
          await cacheGeneratedTts(
            data.id,
            buildLotTtsText({
              id: data.id,
              prompt,
              tier: data.tier,
              misread: data.misread,
              roast: data.roast,
              shareCardCaption: data.shareCardCaption,
              price: Number(data.price),
            }),
          );
        }
        if (data.roomCode) {
          router.push(`/room/${data.roomCode}`);
          return;
        }
        router.push(`/lot/${data.id}`);
        return;
      }
      throw new Error("no id");
    } catch {
      submittedRef.current = false;
      setSubmitting(false);
      alert("拍卖师走神了，请再提交一次。");
    }
  }, [playSound, prompt, promptId, roomCode, router]);

  // auto-submit when time runs out
  useEffect(() => {
    if (left === 0) void submit();
  }, [left, submit]);

  useEffect(() => {
    if (left > 0 && left <= 10) playSound("tick", 0.45);
    if (left === 3) playSound("countdownFinal", 0.6);
  }, [left, playSound]);

  const pct = left / DURATION;
  const dash = 2 * Math.PI * 26;

  return (
    <main className="draw-arena-page pb-safe pt-safe no-select mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-4">
      <BgmScene
        name={submitting ? "appraisal" : "draw"}
        volume={submitting ? 0.18 : 0.24}
      />
      {/* lot ribbon + countdown */}
      <div className="flex items-center justify-between gap-3">
        <div className="rounded-full border border-gold/40 bg-black/30 px-3 py-1 text-xs text-gold">
          第 {lotNo} 号拍品
        </div>
        <div className="relative h-16 w-16 shrink-0">
          <svg viewBox="0 0 60 60" className="h-16 w-16 -rotate-90">
            <circle
              cx="30"
              cy="30"
              r="26"
              fill="none"
              stroke="#111026"
              strokeWidth="6"
            />
            <circle
              cx="30"
              cy="30"
              r="26"
              fill="none"
              stroke={left <= 10 ? "#ff365d" : "#19e6ff"}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={dash}
              strokeDashoffset={dash * (1 - pct)}
              style={{ transition: "stroke-dashoffset 1s linear" }}
            />
          </svg>
          <span
            className={`absolute inset-0 flex items-center justify-center text-lg font-bold ${
              left <= 10 ? "text-crimson" : "text-cream"
            }`}
          >
            {left}
          </span>
        </div>
      </div>

      {/* prompt banner */}
      <div className="draw-prompt-panel mt-2 rounded-xl border border-gold/30 bg-gradient-to-b from-[#17112d] to-[#050711] px-4 py-3 text-center shadow-lg shadow-cyan-950/30">
        <span className="text-xs text-gold/70">本场命题</span>
        <p className="text-lg font-bold text-cream">画：{prompt}</p>
        <button
          onClick={() => void reroll()}
          disabled={Boolean(roomCode) || touched || submitting || promptLoading}
          className="pixel-button-shell pixel-button-pill mt-3 min-h-9 px-5 py-2 text-xs font-black disabled:opacity-30"
        >
          {roomCode ? "本轮锁定" : promptLoading ? "生成中" : "AI 换题"}
        </button>
      </div>

      {/* canvas */}
      <div className="draw-canvas-frame mt-3 aspect-square w-full overflow-hidden rounded-2xl border-4 border-gold/80 bg-white shadow-[0_10px_40px_rgba(0,0,0,0.5)]">
        <canvas
          ref={canvasRef}
          className="h-full w-full touch-none"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerLeave={onUp}
        />
      </div>

      {/* toolbar */}
      <div className="draw-toolbar mt-3 flex flex-wrap items-center justify-center gap-2 rounded-xl bg-black/30 p-2">
        <div className="flex items-center gap-2">
          {COLORS.map((c) => (
            <button
              key={c}
              aria-label={`color ${c}`}
              onClick={() => {
                setColor(c);
                playSound("button", 0.38);
              }}
              className={`h-7 w-7 rounded-full border-2 ${
                color === c ? "border-gold" : "border-white/20"
              }`}
              style={{ background: c }}
            />
          ))}
        </div>
        <div className="flex items-center gap-2">
          {SIZES.map((s) => (
            <button
              key={s}
              aria-label={`size ${s}`}
              onClick={() => {
                setSize(s);
                playSound("button", 0.38);
              }}
              className={`flex h-7 w-7 items-center justify-center rounded-full border ${
                size === s ? "border-gold bg-gold/20" : "border-white/20"
              }`}
            >
              <span
                className="block rounded-full bg-cream"
                style={{
                  width: Math.max(4, s / 3),
                  height: Math.max(4, s / 3),
                }}
              />
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={undo}
            className="pixel-button-shell pixel-button-pill min-h-8 px-4 py-1 text-xs font-black text-cream/90"
          >
            撤销
          </button>
          <button
            onClick={clear}
            className="pixel-button-shell pixel-button-pill min-h-8 px-4 py-1 text-xs font-black text-cream/90"
          >
            清空
          </button>
        </div>
      </div>

      {/* submit */}
      <button
        onClick={() => void submit()}
        disabled={submitting}
        className="draw-submit-button btn-gold mt-4 flex min-h-20 items-center justify-center gap-2 px-5 py-4 text-xl font-bold disabled:opacity-70"
      >
        {submitting ? "拍卖师正在鉴定…" : "提交上拍"}
        {!submitting && (
          <img src="/art/gavel.png" alt="" className="h-6 w-auto" />
        )}
      </button>

      {/* appraising overlay */}
      {submitting && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-velvet/90 backdrop-blur">
          <img
            src="/art/mascot-cat.png"
            alt=""
            className="w-40 animate-bounce drop-shadow-2xl"
          />
          <p className="text-gilt text-xl font-bold">拍卖师正在鉴定…</p>
          <p className="text-sm text-cream/60">正在生成点评与语音</p>
        </div>
      )}
    </main>
  );
}
