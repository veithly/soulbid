# SoulBid Architecture

## Product Shape

SoulBid is a browser game with four visible surfaces:

- `/` starts the experience and routes players into drawing, room play, or
  joining a room.
- `/play` runs the one-minute canvas round.
- `/lot/[id]` reveals the auction result and supports rebidding, replay, and
  share-card generation.
- `/gallery`, `/profile`, `/profile/[id]`, `/rooms`, and `/room/[code]` make the
  game replayable outside a single solo round.

The main loop is deliberately short: prompt, draw, appraise, reveal, share or
replay.

## Runtime

- Framework: Next.js App Router.
- Deployment target: Cloudflare Workers via OpenNext.
- Static assets: served through the OpenNext `ASSETS` binding.
- Persistence: Cloudflare KV through the `SOULBID_KV` binding.
- AI appraisal: OpenAI-compatible API configured by `OPENAI_BASE_URL` and
  `OPENAI_DEFAULT_MODEL`.
- TTS: Mimo-compatible TTS configured by `MIMO_TTS_BASE_URL`,
  `MIMO_TTS_MODEL`, and `MIMO_TTS_VOICE`.

## Route Handlers

- `POST /api/appraise`: accepts a drawing image and prompt, calls appraisal,
  stores a lot, and returns the created record.
- `POST /api/bid`: raises a lot price and appends bid history.
- `GET /api/lots`: returns gallery data for all lots or the current visitor.
- `GET /api/profile`: returns the current visitor profile and lots.
- `GET /api/profile/[id]`: profile pages are rendered from persisted user and
  lot data.
- `GET /api/prompts`: deals drawing prompts.
- `GET/POST /api/rooms`: creates and lists room state.
- `GET/POST /api/rooms/[code]`: reads or updates a room.
- `POST /api/tts`: generates speech audio for the auctioneer result.

## Data Model

The core stored objects are:

- User: visitor id, display name, avatar, lots, and aggregate value.
- Lot: prompt, image, price, tier, owner, roast, visual read, debate/reasoning
  notes, source, next prompt, bid count, and bid history.
- Bid record: bidder, amount, resulting price, and timestamp.
- Room: room code, prompt, submissions, status, and player-facing metadata.

KV stores these records under a single application namespace. The app keeps the
schema simple because the hackathon loop favors low-latency reads and small
records over relational queries.

## Client Components

- `DrawArena`: canvas, timer, tools, submit flow, and room-aware drawing.
- `LotCard`: reveal choreography, price roll, speech replay, bid history,
  profile linking, and share-card export.
- `AuctionWall`: gallery grid, leaderboard, bidding, and compact mobile actions.
- `HomeStartPanel`: start drawing, start game, and join-room entry points.
- `ProfileDetail`: personal and public profile views.
- `RoomBoard`: room creation, joining, and room result surface.
- `GlobalBackButton` and `SoundToggle`: fixed global controls with mobile safe
  area placement.

## Deployment

`wrangler.jsonc` declares:

- Worker name: `soulbid`
- Main entry: `.open-next/worker.js`
- Static asset binding: `ASSETS`
- KV binding: `SOULBID_KV`
- Node compatibility flag: `nodejs_compat`
- Public runtime variables for model endpoints and TTS defaults

Deployment commands:

```bash
npm run cf:build
npx opennextjs-cloudflare deploy
```

or:

```bash
npm run cf:deploy
```

## Verification Surface

Minimum checks before submitting the live URL:

```bash
npm run build
npx tsc --noEmit
curl -I https://soulbid.veithly.workers.dev
curl -I https://soulbid.veithly.workers.dev/play
curl "https://soulbid.veithly.workers.dev/api/lots?scope=mine"
```
