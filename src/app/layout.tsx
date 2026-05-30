import type { Metadata, Viewport } from "next";
import { Noto_Serif_SC, Noto_Sans_SC } from "next/font/google";
import GlobalBackButton from "@/components/GlobalBackButton";
import SoundToggle from "@/components/SoundToggle";
import "./globals.css";

// CJK fonts: preload:false avoids the subset-required error and keeps build light.
// next/font self-hosts these, so they load from our own origin (China-friendly).
const serif = Noto_Serif_SC({
  weight: ["700", "900"],
  display: "swap",
  preload: false,
  variable: "--font-serif",
});
const sans = Noto_Sans_SC({
  weight: ["400", "500", "700"],
  display: "swap",
  preload: false,
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "灵魂拍卖行 · SoulBid",
  description: "60秒街机涂鸦拍卖，一张烂画也能拍出天价。",
};

export const viewport: Viewport = {
  themeColor: "#050711",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN" className={`${serif.variable} ${sans.variable}`}>
      <body>
        <SoundToggle />
        <GlobalBackButton />
        {children}
      </body>
    </html>
  );
}
