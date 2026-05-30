import Link from "next/link";
import { cookies } from "next/headers";
import RoomBoard from "@/components/RoomBoard";
import { getRoom } from "@/lib/store";
import { VISITOR_COOKIE } from "@/lib/identity";

export const dynamic = "force-dynamic";

export default async function RoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const room = await getRoom(code);
  const viewerId = (await cookies()).get(VISITOR_COOKIE)?.value ?? null;

  if (!room) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col items-center justify-center gap-4 px-6 text-center">
        <img src="/art/mascot-cat.png" alt="" className="w-32" />
        <p className="text-gilt text-xl font-bold">这个房间不存在</p>
        <p className="text-sm text-cream/60">检查房间码，或者重新创建一个竞技房。</p>
        <Link href="/rooms" className="btn-gold rounded-2xl px-6 py-3 font-bold">
          去开房
        </Link>
      </main>
    );
  }

  return (
    <RoomBoard
      initialRoom={room}
      initialIsHost={viewerId === room.hostUserId}
      initialIsPlayer={room.players.some((player) => player.userId === viewerId)}
    />
  );
}
