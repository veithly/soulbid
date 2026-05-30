"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useSoundEffects } from "@/lib/sound";

export default function SoundLink({
  onClick,
  ...props
}: ComponentProps<typeof Link>) {
  const playSound = useSoundEffects();

  return (
    <Link
      {...props}
      onClick={(event) => {
        playSound("button", 0.55);
        onClick?.(event);
      }}
    />
  );
}
