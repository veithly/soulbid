"use client";

import { useEffect, useRef } from "react";
import { BGM, type BgmName, useSoundMuted } from "@/lib/sound";

export default function BgmScene({
  name,
  volume = 0.26,
}: {
  name: BgmName;
  volume?: number;
}) {
  const [muted] = useSoundMuted();
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = new Audio(BGM[name]);
    audio.loop = true;
    audio.volume = volume;
    audio.preload = "auto";
    audioRef.current = audio;

    const start = () => {
      if (muted) return;
      void audio.play().catch(() => undefined);
    };

    start();
    window.addEventListener("pointerdown", start, { once: true });
    window.addEventListener("keydown", start, { once: true });

    return () => {
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
      audio.pause();
      audioRef.current = null;
    };
  }, [name, volume, muted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    if (muted) {
      audio.pause();
      return;
    }
    void audio.play().catch(() => undefined);
  }, [muted, volume]);

  return null;
}
