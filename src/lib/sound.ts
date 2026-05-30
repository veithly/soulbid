"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const SOUND_MUTED_KEY = "soulbid_muted";
export const SOUND_MUTED_EVENT = "soulbid:sound-muted";

export const BGM = {
  lobby: "/audio/bgm-auction-lobby.mp3",
  draw: "/audio/bgm-draw-rush.mp3",
  appraisal: "/audio/bgm-appraisal-suspense.mp3",
  gallery: "/audio/bgm-gallery-wall.mp3",
} as const;

export const SFX = {
  button: "/audio/button-coin.wav",
  tick: "/audio/countdown-tick.wav",
  countdownFinal: "/audio/countdown-final.wav",
  promptReveal: "/audio/prompt-reveal.wav",
  hammer: "/audio/hammer-hit.wav",
  priceRoll: "/audio/price-roll.wav",
  cardFlip: "/audio/card-flip.wav",
  highTier: "/audio/high-tier-fanfare.wav",
  failPrice: "/audio/fail-price.wav",
  confetti: "/audio/confetti-pop.wav",
} as const;

type SoundMutedEvent = CustomEvent<{ muted: boolean }>;
export type BgmName = keyof typeof BGM;
export type SfxName = keyof typeof SFX;

export function readSoundMuted() {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(SOUND_MUTED_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeSoundMuted(muted: boolean) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SOUND_MUTED_KEY, muted ? "1" : "0");
  } catch {
    /* ignore */
  }
  window.dispatchEvent(
    new CustomEvent(SOUND_MUTED_EVENT, { detail: { muted } }),
  );
}

export function useSoundMuted() {
  const [muted, setMutedState] = useState(() => readSoundMuted());

  useEffect(() => {
    setMutedState(readSoundMuted());

    const onCustom = (event: Event) => {
      setMutedState(
        (event as SoundMutedEvent).detail?.muted ?? readSoundMuted(),
      );
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === SOUND_MUTED_KEY) setMutedState(event.newValue === "1");
    };

    window.addEventListener(SOUND_MUTED_EVENT, onCustom);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(SOUND_MUTED_EVENT, onCustom);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setMuted = useCallback((next: boolean) => {
    setMutedState(next);
    writeSoundMuted(next);
  }, []);

  return [muted, setMuted] as const;
}

export function useSoundEffects() {
  const [muted] = useSoundMuted();
  const mutedRef = useRef(muted);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  return useCallback((name: SfxName, volume = 0.72) => {
    if (mutedRef.current || typeof window === "undefined") return;
    try {
      const audio = new Audio(SFX[name]);
      audio.volume = volume;
      void audio.play().catch(() => undefined);
    } catch {
      /* no audio */
    }
  }, []);
}
