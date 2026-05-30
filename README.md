# SoulBid

SoulBid is a 60-second drawing auction game where bad art becomes the point.
Players get an absurd prompt, draw under a countdown, and send the doodle to an
AI auctioneer that returns a roast, a hammer price, a rarity tier, and a
shareable lot card.

[Live app](https://soulbid.veithly.workers.dev) · [Architecture](docs/ARCHITECTURE.md) · [Cloudflare notes](docs/cloudflare-deployment.md)

![SoulBid home screen](docs/screenshots/01-home-desktop.png)

## Why It Exists

Most drawing games reward skill. SoulBid rewards the opposite: the drawing can be
messy, rushed, or barely recognizable, and that makes the appraisal funnier. The
game is built for a room full of people with phones: scan, draw for one minute,
get roasted, then compare whose terrible sketch sold for the most.

## What It Does

- Starts a one-minute drawing round from a responsive canvas.
- Deals absurd prompts that are quick to understand and hard to draw cleanly.
- Uses AI vision appraisal to produce a roast, price, tier, visual read, and
  share caption.
- Persists lots, profiles, bid history, and room submissions in Cloudflare KV.
- Shows a public auction wall, leaderboard, personal profile pages, and lot
  detail pages.
- Supports solo play, room play, joining a room, replaying, rebidding, and
  exporting a share card.

![SoulBid drawing arena](docs/screenshots/02-play-arena-desktop.png)

![SoulBid lot reveal](docs/screenshots/03-lot-detail-desktop.png)

![SoulBid auction wall](docs/screenshots/04-gallery-desktop.png)

## Core Flow

1. Open the live app and choose **Start Drawing** or join a room.
2. Draw the prompt before the timer runs out.
3. Submit the doodle to the auction.
4. Watch the hammer price, roast, and tier reveal.
5. Share the card, raise the bid, view the artist profile, or play again.

## Architecture Snapshot

SoulBid is a single Next.js App Router project deployed to Cloudflare Workers
through OpenNext. The app uses Route Handlers for appraisal, lots, bids, rooms,
profiles, prompts, and TTS. Cloudflare KV is the persistent store for users,
lots, room state, bid history, and generated records.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the data model, routes, and
deployment surface.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Verification

```bash
npm run build
npx tsc --noEmit
```

Cloudflare deployment uses:

```bash
npm run cf:deploy
```

## Environment

Required production secrets are stored as Wrangler secrets:

- `OPENAI_API_KEY`
- `MIMO_TTS_API_KEY`

Public runtime settings and Cloudflare bindings are defined in `wrangler.jsonc`.

## License

Private hackathon prototype unless a separate license is added.
