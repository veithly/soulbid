#!/usr/bin/env python3
"""Verify the OpenAI-compatible endpoint actually supports IMAGE input (vision).
Draws a crude house doodle, sends it as a data-URI image_url, prints the reply.
Env: OPENAI_API_KEY / OPENAI_BASE_URL / OPENAI_DEFAULT_MODEL (source .env.local first).
"""
import os, io, json, base64, urllib.request, urllib.error
from PIL import Image, ImageDraw

KEY = os.environ["OPENAI_API_KEY"]
BASE = os.environ["OPENAI_BASE_URL"].rstrip("/")
MODEL = os.environ["OPENAI_DEFAULT_MODEL"]

# --- draw a deliberately crude house (square + triangle roof + door + sun) ---
img = Image.new("RGB", (360, 360), "white")
d = ImageDraw.Draw(img)
d.rectangle([110, 170, 250, 300], outline="black", width=5)      # house body
d.polygon([(95, 170), (180, 95), (265, 170)], outline="black")   # roof
d.rectangle([160, 235, 200, 300], outline="black", width=4)      # door
d.ellipse([285, 30, 335, 80], outline="black", width=4)          # sun
for x0, y0, x1, y1 in [(310,5,310,28),(310,82,310,105),(262,55,285,55),(335,55,358,55)]:
    d.line([x0, y0, x1, y1], fill="black", width=3)              # sun rays
buf = io.BytesIO(); img.save(buf, format="PNG")
b64 = base64.b64encode(buf.getvalue()).decode()
data_uri = f"data:image/png;base64,{b64}"
print(f"test image bytes={buf.tell()} b64len={len(b64)}")

payload = {
    "model": MODEL,
    "messages": [{
        "role": "user",
        "content": [
            {"type": "text", "text": "仔细看这张图，先用一句话说出你看到的具体物体（中文），再用一句毒舌点评它画得怎么样。"},
            {"type": "image_url", "image_url": {"url": data_uri}},
        ],
    }],
    "max_tokens": 1500,
    "temperature": 0.8,
}

req = urllib.request.Request(
    f"{BASE}/chat/completions",
    data=json.dumps(payload).encode(),
    headers={"Authorization": f"Bearer {KEY}", "Content-Type": "application/json"},
    method="POST",
)
try:
    with urllib.request.urlopen(req, timeout=120) as r:
        body = json.loads(r.read().decode())
except urllib.error.HTTPError as e:
    print("HTTP", e.code); print(e.read().decode()[:2000]); raise SystemExit(1)

msg = body.get("choices", [{}])[0].get("message", {})
print("\n=== finish_reason:", body.get("choices", [{}])[0].get("finish_reason"))
print("=== usage:", body.get("usage"))
print("=== reasoning_len:", len((msg.get("reasoning_content") or "")))
print("=== CONTENT >>>\n", msg.get("content"))
