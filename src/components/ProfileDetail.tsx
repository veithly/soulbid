import Link from "next/link";
import type { Lot, User } from "@/lib/types";
import { formatPrice, tierColor } from "@/lib/format";

export default function ProfileDetail({
  user,
  lots,
  isMine = false,
}: {
  user: User;
  lots: Lot[];
  isMine?: boolean;
}) {
  const total = lots.reduce((sum, lot) => sum + lot.price, 0);
  const bids = lots.reduce((sum, lot) => sum + (lot.bids ?? 0), 0);
  const topLot = lots[0];

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-12 pt-5">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-gold/20 pb-5">
        <div className="flex min-w-0 items-center gap-4">
          <img
            src={user.avatarUrl}
            alt=""
            className="h-16 w-16 shrink-0 rounded-full border-2 border-gold/40 bg-white"
          />
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold/70">
              {isMine ? "我的拍卖档案" : "玩家档案"}
            </p>
            <h1 className="text-gilt truncate text-3xl font-black">{user.displayName}</h1>
            <p className="mt-1 text-sm text-cream/55">ID · {user.id}</p>
          </div>
        </div>
        <div className="flex gap-2">
          {isMine && (
            <Link href="/rooms" className="pixel-button-shell pixel-button-toolbar px-4 py-2 font-bold">
              改玩家名
            </Link>
          )}
          <Link href="/gallery" className="btn-gold px-5 py-2 font-bold">
            回拍卖墙
          </Link>
        </div>
      </header>

      <section className="grid gap-3 py-5 sm:grid-cols-4">
        <Stat label="上拍作品" value={`${lots.length} 件`} />
        <Stat label="累计身价" value={formatPrice(total)} />
        <Stat label="最高落槌" value={topLot ? formatPrice(topLot.price) : "¥0"} />
        <Stat label="累计加价" value={`${bids} 次`} />
      </section>

      {lots.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-4 py-20 text-center">
          <img src="/art/mascot-cat.png" alt="" className="w-36" />
          <p className="text-gilt text-xl font-bold">
            {isMine ? "你还没有上拍作品" : "这位玩家还没有上拍作品"}
          </p>
          {isMine && (
            <Link href="/play" className="btn-gold min-h-14 px-7 py-4 font-bold">
              去作画
            </Link>
          )}
        </section>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lots.map((lot) => (
            <Link
              key={lot.id}
              href={`/lot/${lot.id}`}
              className="group rounded-xl border border-gold/35 bg-black/25 p-2 transition hover:border-gold/70"
            >
              <img
                src={lot.image}
                alt={lot.prompt}
                className="aspect-square w-full rounded-lg bg-white object-contain"
              />
              <div className="mt-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="line-clamp-1 text-sm font-bold text-cream">{lot.prompt}</p>
                  <p className="mt-1 line-clamp-1 text-xs text-cream/50">
                    {lot.misread ? `AI 误读：${lot.misread}` : "查看作品详情"}
                  </p>
                </div>
                <p className="text-gilt shrink-0 text-sm font-black tabular-nums">
                  {formatPrice(lot.price)}
                </p>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                <span style={{ color: tierColor(lot.tier) }}>{lot.tier}</span>
                <span className="text-cream/45">{lot.bids ? `${lot.bids} 次加价` : "暂无加价"}</span>
              </div>
            </Link>
          ))}
        </section>
      )}
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-gold/25 bg-black/25 px-4 py-3">
      <p className="text-xs text-cream/45">{label}</p>
      <p className="text-gilt mt-1 text-xl font-black">{value}</p>
    </div>
  );
}
