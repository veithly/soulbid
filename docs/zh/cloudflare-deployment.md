# Cloudflare 部署

## 生产地址

- Worker: `soulbid`
- URL: `https://soulbid.veithly.workers.dev`
- 存储: Cloudflare KV 绑定 `SOULBID_KV`

## 必需 Cloudflare 资源

`wrangler.jsonc` 绑定:

- `SOULBID_KV`: 用 `soulbid:db:v1` 保存用户和作品
- `ASSETS`: OpenNext 静态资源
- `OPENAI_BASE_URL`: OpenAI-compatible endpoint
- `OPENAI_DEFAULT_MODEL`: 鉴定模型名

Worker secret:

- `OPENAI_API_KEY`
- `MIMO_TTS_API_KEY`

## 命令

```bash
npm run test:unit
npx tsc --noEmit
npm run cf:build
npx opennextjs-cloudflare deploy
```

Cloudflare 部署使用 webpack build:

```bash
npm run build
```

`npm run build` 对应 `next build --webpack`，因为 Turbopack build 在 OpenNext Workers 运行时出现过错误。

## 验证

```bash
curl -I https://soulbid.veithly.workers.dev
curl -I https://soulbid.veithly.workers.dev/play
curl "https://soulbid.veithly.workers.dev/api/lots?scope=mine"
```

预期结果: 三个检查都返回 HTTP 200。lots endpoint 应返回包含 `scope`, `count`, `allCount`, `lots` 的 JSON。
