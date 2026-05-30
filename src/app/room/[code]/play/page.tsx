import Link from "next/link";
import DrawArena from "@/components/DrawArena";
import { getRoom } from "@/lib/store";
import { currentRoomRound } from "@/lib/room-utils";

export const dynamic = "force-dynamic";

export default async function RoomPlayPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const room = await getRoom(code);
  const round = room ? currentRoomRound(room) : null;

  if (!room || !round) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col items-center justify-center gap-4 px-6 text-center">
        <img src="/art/mascot-cat.png" alt="" className="w-32" />
        <p className="text-gilt text-xl font-bold">本轮还没开</p>
        <Link href={`/room/${code}`} className="btn-gold rounded-2xl px-6 py-3 font-bold">
          回房间
        </Link>
      </main>
    );
  }

  return (
    <DrawArena
      pool={[{ id: round.promptId, text: round.prompt }]}
      initialIndex={0}
      lotNo={`${room.code} · 第 ${room.currentRound} 轮`}
      roomCode={room.code}
    />
  );
}
