import Link from "next/link";
import { cookies } from "next/headers";
import ProfileDetail from "@/components/ProfileDetail";
import { getUser, listLots } from "@/lib/store";
import { readVisitorId } from "@/lib/identity";

export const dynamic = "force-dynamic";

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [user, lots] = await Promise.all([getUser(id), listLots({ userId: id })]);
  const viewerId = readVisitorId((await cookies()).toString());
  const fallback = lots[0]
    ? {
        id,
        displayName: lots[0].ownerName,
        avatarUrl: lots[0].ownerAvatarUrl,
        createdAt: lots[0].createdAt,
      }
    : null;

  if (!user && !fallback) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col items-center justify-center gap-4 px-6 text-center">
        <img src="/art/mascot-cat.png" alt="" className="w-32" />
        <p className="text-gilt text-xl font-bold">没有找到这位玩家</p>
        <p className="text-sm text-cream/60">可能还没有上拍作品，或者档案已被清理。</p>
        <Link href="/gallery" className="btn-gold rounded-2xl px-6 py-3 font-bold">
          回拍卖墙
        </Link>
      </main>
    );
  }

  return <ProfileDetail user={user ?? fallback!} lots={lots} isMine={viewerId === id} />;
}
