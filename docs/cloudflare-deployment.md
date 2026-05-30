# Cloudflare Deployment

## Production URL

- Worker: `soulbid`
- URL: `https://soulbid.veithly.workers.dev`
- Storage: Cloudflare KV binding `SOULBID_KV`

## Required Cloudflare Resources

`wrangler.jsonc` binds:

- `SOULBID_KV`: stores users and lots under `soulbid:db:v1`
- `ASSETS`: OpenNext static assets
- `OPENAI_BASE_URL`: OpenAI-compatible endpoint
- `OPENAI_DEFAULT_MODEL`: appraisal model name

Worker secret:

- `OPENAI_API_KEY`
- `MIMO_TTS_API_KEY`

## Commands

```bash
npm run test:unit
npx tsc --noEmit
npm run cf:build
npx opennextjs-cloudflare deploy
```

Use webpack builds for Cloudflare:

```bash
npm run build
```

`npm run build` maps to `next build --webpack` because the Turbopack build produced a Workers runtime error under OpenNext.

## Verification

```bash
curl -I https://soulbid.veithly.workers.dev
curl -I https://soulbid.veithly.workers.dev/play
curl "https://soulbid.veithly.workers.dev/api/lots?scope=mine"
```

Expected result: HTTP 200 for all three checks. The lots endpoint should return JSON with `scope`, `count`, `allCount`, and `lots`.
