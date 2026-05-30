import BgmScene from "@/components/BgmScene";
import HomeStartPanel from "@/components/HomeStartPanel";
import { generateDrawingPrompt } from "@/lib/prompt-generator";

export const dynamic = "force-dynamic";

export default async function Home() {
  const todayPrompt = await generateDrawingPrompt();
  const playHref = `/play?prompt=${encodeURIComponent(todayPrompt.text)}&promptId=${encodeURIComponent(todayPrompt.id)}`;

  return (
    <main className="arcade-shell pb-safe pt-safe no-select">
      <BgmScene name="lobby" volume={0.24} />
      <div className="arcade-screen mx-auto flex min-h-dvh w-full max-w-[520px] flex-col px-4 sm:px-6">
        <header className="arcade-topbar">
          <div className="arcade-brand">
            <span className="arcade-icon-cell">
              <img src="/art/gavel.png" alt="" />
            </span>
            <span className="arcade-wordmark">灵魂拍卖行</span>
          </div>
          <div className="arcade-live-badge">
            <span />
            正在拍卖
          </div>
        </header>

        <section className="arcade-hero">
          <div className="arcade-kicker">60秒 · 涂鸦 · 落槌价</div>

          <h1 className="pixel-title">
            烂画也能
            <br />
            <span>拍出天价</span>
          </h1>

          <div className="arcade-stage" aria-hidden="true">
            <img
              src="/art/ribbon-banner.png"
              alt=""
              className="arcade-stage-ribbon"
            />

            <div className="arcade-frame-wrap">
              <div className="arcade-doodle-card">
                <div className="arcade-doodle-sun" />
                <div className="arcade-doodle-cloud" />
                <div className="arcade-doodle-monster">
                  <span className="eye left" />
                  <span className="eye right" />
                  <span className="mouth" />
                  <span className="arm left" />
                  <span className="arm right" />
                  <span className="leg left" />
                  <span className="leg right" />
                </div>
              </div>
              <img src="/art/frame.png" alt="" className="arcade-frame" />
              <img src="/art/pedestal.png" alt="" className="arcade-pedestal" />
              <img src="/art/mascot-cat.png" alt="" className="arcade-mascot" />
              <img src="/art/coins.png" alt="" className="arcade-coins" />
            </div>
          </div>

          <div className="arcade-prompt-chip">
            <span className="arcade-chat-pixel" />
            <span className="arcade-prompt-label">本场命题</span>
            <span className="arcade-prompt-text">{todayPrompt.text}</span>
          </div>
        </section>

        <HomeStartPanel playHref={playHref} />
      </div>
    </main>
  );
}
