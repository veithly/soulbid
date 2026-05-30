# Art Asset Manifest — SoulBid · 灵魂拍卖行

Bespoke prop assets in the **high-contrast arcade pixel auction** lane.

Pipeline: built-in image generation on removable chroma-key backgrounds -> local chroma-key cutout with soft matte / despill -> transparent PNG in `public/art`. The previous velvet-auction-house set is backed up in `public/art/original-auction-house/`.

Palette: near-black `#050711`, electric cyan `#19e6ff`, hot magenta `#ff2ca7`, coin yellow `#ffd53a`, alert red `#ff365d`.

| File                           | Size (px) | Transparent | Used by                            | Purpose                                                                                                              |
| ------------------------------ | --------- | ----------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `arcade-auction-bg-v1.png`     | 941x1672  | no          | landing background                 | Pixel arcade auction stage with neon cabinets, grid floor, coin piles, lights, and center negative space for DOM UI. |
| `mascot-cat.png`               | 1199x1312 | yes         | landing, loading, empty states     | Pixel auctioneer cat with top hat, monocle, bow tie, and gavel.                                                      |
| `gavel.png`                    | 1254x1254 | yes         | logo, CTA accent, hammer animation | Pixel gold gavel and sound block with cyan/magenta rim lights.                                                       |
| `frame.png`                    | 1179x1334 | yes         | landing hero, lot cards            | Gold pixel frame with neon gem accents and light paper center for the doodle lot.                                    |
| `pedestal.png`                 | 1536x1024 | yes         | landing hero                       | Pixel arcade stage pedestal / platform beneath the framed lot.                                                       |
| `coins.png`                    | 1536x1024 | yes         | landing hero, price motifs         | Pixel coin stack and auction tokens with loose sparkle bits.                                                         |
| `ribbon-banner.png`            | 2172x724  | yes         | prompt/status banners              | Neon magenta arcade plaque with gold and cyan bevels.                                                                |
| `paddle.png`                   | 1024x1536 | yes         | bid/share accent                   | Pixel bidding paddle prop for auction actions.                                                                       |
| `wax-seal.png`                 | 1254x1254 | yes         | lot certificate stamp              | Pixel stamp/seal prop for appraisal and result moments.                                                              |
| `rosette.png`                  | 1129x1393 | yes         | tier badge / leaderboard           | Pixel prize rosette for winner and rarity states.                                                                    |
| `buttons/button-primary.png`   | 1683x536  | yes         | primary CTA backgrounds            | AI-generated cyan/gold pixel arcade button plate, chroma-key cutout.                                                 |
| `buttons/button-secondary.png` | 1601x490  | yes         | secondary CTA backgrounds          | AI-generated magenta/gold pixel arcade button plate, chroma-key cutout.                                              |
| `buttons/button-icon.png`      | 444x421   | yes         | compact icon buttons               | AI-generated cyan/gold square pixel button plate, split from compact source sheet.                                   |
| `buttons/button-pill.png`      | 527x243   | yes         | small chips and toggles            | AI-generated magenta/cyan pill pixel button plate, split from compact source sheet.                                  |
| `buttons/button-toolbar.png`   | 769x356   | yes         | toolbar and inline action buttons  | AI-generated cyan/gold medium pixel button plate, split from compact source sheet.                                   |

## Notes

- Visible Chinese text is rendered in the frontend, not baked into image assets.
- `coins.png` and `ribbon-banner.png` used border-sampled key removal because their generated source backgrounds were not perfectly flat green.
- Button source renders live in `public/art/button-sources/*-green.png`; rerun `npm run art:buttons` after replacing them.
- Keep the old filenames stable so existing components automatically receive the arcade replacements.
