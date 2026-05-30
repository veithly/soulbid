"use client";

import { usePathname, useRouter } from "next/navigation";
import { useSoundEffects } from "@/lib/sound";

export default function GlobalBackButton() {
  const pathname = usePathname();
  const router = useRouter();
  const playSound = useSoundEffects();

  if (pathname === "/") return null;

  const goBack = () => {
    playSound("button", 0.45);
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/");
  };

  return (
    <button
      type="button"
      onClick={goBack}
      className="global-back-button"
      aria-label="返回上一页"
    >
      <span aria-hidden="true">←</span>
      返回
    </button>
  );
}
