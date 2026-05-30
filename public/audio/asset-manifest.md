# Audio Asset Manifest - SoulBid

Short sound effects generated locally with `npm run audio:sfx`.

Long-form background music should be generated separately with MiniMax and placed in this folder as compressed web audio, preferably `.mp3` or `.ogg`.

| File                    | Duration | Use                                                   |
| ----------------------- | -------: | ----------------------------------------------------- |
| `button-coin.wav`       |    0.26s | CTA taps, toolbar selections, small confirmations.    |
| `countdown-tick.wav`    |    0.18s | Per-second countdown ticks, especially from 10s down. |
| `countdown-final.wav`   |    1.25s | Final three-count warning before auto-submit.         |
| `prompt-reveal.wav`     |     2.4s | Prompt card reveal / new round dealt.                 |
| `hammer-hit.wav`        |    0.72s | Main gavel impact in the lot result reveal.           |
| `price-roll.wav`        |     2.6s | Hammer price rolling upward.                          |
| `card-flip.wav`         |    0.52s | Lot card flip / share card generation.                |
| `high-tier-fanfare.wav` |     4.2s | Rare tier reveal or leaderboard crown.                |
| `fail-price.wav`        |     2.1s | Low hammer price / comic failure.                     |
| `confetti-pop.wav`      |    1.35s | Confetti burst after price/tier reveal.               |

Suggested MiniMax long BGM targets:

| File                         | Target length | Scene                               |
| ---------------------------- | ------------: | ----------------------------------- |
| `bgm-auction-lobby.mp3`      |   45-60s loop | Landing page and idle auction mood. |
| `bgm-draw-rush.mp3`          |      60s loop | The drawing round.                  |
| `bgm-appraisal-suspense.mp3` |   20-30s loop | AI appraisal waiting state.         |
| `bgm-gallery-wall.mp3`       |   45-60s loop | Gallery wall and leaderboard.       |
