import Link from "next/link";
import { cookies } from "next/headers";
import { getLot } from "@/lib/store";
import { readVisitorId } from "@/lib/identity";
import LotCard from "@/components/LotCard";
import BgmScene from "@/components/BgmScene";

export const dynamic = "force-dynamic";

export default async function LotPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const lot = await getLot(id);
  const viewerId = readVisitorId((await cookies()).toString());

  if (!lot) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col items-center justify-center gap-4 px-6 text-center">
        <img src="/art/mascot-cat.png" alt="" className="w-32" />
        <p className="text-gilt text-xl font-bold">这件拍品已流拍</p>
        <p className="text-sm text-cream/60">
          拍品记录不在了，请重新提交一件作品。
        </p>
        <Link href="/play" className="btn-gold rounded-2xl px-6 py-3 font-bold">
          再画一张
        </Link>
      </main>
    );
  }

  return (
    <>
      <BgmScene name="appraisal" volume={0.18} />
      <LotCard lot={lot} isMine={viewerId === lot.userId} />
    </>
  );
}
