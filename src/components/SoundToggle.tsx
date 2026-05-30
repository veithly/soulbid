"use client";

import { useSoundEffects, useSoundMuted } from "@/lib/sound";

export default function SoundToggle() {
  const [muted, setMuted] = useSoundMuted();
  const playSound = useSoundEffects();

  return (
    <button
      type="button"
      aria-label={muted ? "开启声音" : "关闭声音"}
      onClick={() => {
        playSound("button", 0.42);
        setMuted(!muted);
      }}
      className="sound-toggle-button"
    >
      {muted ? "🔇" : "🔊"}
    </button>
  );
}
