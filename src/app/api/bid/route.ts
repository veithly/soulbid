import { NextResponse } from "next/server";
import { bumpLot } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const { id } = (await req.json()) as { id?: string };
    if (!id) {
      return NextResponse.json({ error: "missing id" }, { status: 400 });
    }
    const lot = await bumpLot(id);
    if (!lot) {
      return NextResponse.json({ error: "not found" }, { status: 404 });
    }
    return NextResponse.json({
      id: lot.id,
      price: lot.price,
      tier: lot.tier,
      bids: lot.bids ?? 0,
      bidder: lot.bidder,
      bidHistory: lot.bidHistory ?? [],
    });
  } catch {
    return NextResponse.json({ error: "server error" }, { status: 500 });
  }
}
