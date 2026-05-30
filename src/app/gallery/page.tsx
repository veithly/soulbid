import AuctionWall from "@/components/AuctionWall";
import BgmScene from "@/components/BgmScene";

export const dynamic = "force-dynamic";

export default function GalleryPage() {
  return (
    <>
      <BgmScene name="gallery" volume={0.22} />
      <AuctionWall />
    </>
  );
}
