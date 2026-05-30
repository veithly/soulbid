import Link from "next/link";
import { cookies } from "next/headers";
import ProfileDetail from "@/components/ProfileDetail";
import { ensureUser, listLots } from "@/lib/store";
import { readVisitorId } from "@/lib/identity";

export const dynamic = "force-dynamic";

export default async function MyProfilePage() {
  const viewerId = readVisitorId((await cookies()).toString());

  if (!viewerId) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col items-center justify-center gap-4 px-6 text-center">
        <img src="/art/mascot-cat.png" alt="" className="w-32" />
        <p className="text-gilt text-xl font-bold">还没有拍卖档案</p>
        <p className="text-sm text-cream/60">先画一张作品，浏览器会自动生成你的玩家档案。</p>
        <Link href="/play" className="btn-gold rounded-2xl px-6 py-3 font-bold">
          去作画
        </Link>
      </main>
    );
  }

  const user = await ensureUser(viewerId);
  const lots = await listLots({ userId: user.id });

  return <ProfileDetail user={user} lots={lots} isMine />;
}
