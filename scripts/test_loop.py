#!/usr/bin/env python3
"""End-to-end test of the SoulBid hero loop against the running dev server.
Draws a crude cat, POSTs to /api/appraise (real MiMo call), then reads /api/lots.
"""
import io, json, base64, urllib.request
from PIL import Image, ImageDraw

BASE = "http://localhost:3000"

# crude cat doodle
img = Image.new("RGB", (400, 400), "white")
d = ImageDraw.Draw(img)
d.ellipse([120, 120, 280, 280], outline="black", width=5)        # head
d.polygon([(130, 140), (110, 70), (180, 120)], outline="black")  # ear L
d.polygon([(270, 140), (290, 70), (220, 120)], outline="black")  # ear R
d.ellipse([165, 180, 185, 200], fill="black")                    # eye L
d.ellipse([215, 180, 235, 200], fill="black")                    # eye R
d.line([(200, 205), (200, 225)], fill="black", width=3)          # nose
for y in (215, 225, 235):                                        # whiskers
    d.line([(150, y), (90, y - 10)], fill="black", width=2)
    d.line([(250, y), (310, y - 10)], fill="black", width=2)
d.line([(200, 280), (200, 350)], fill="black", width=4)          # body
buf = io.BytesIO(); img.save(buf, format="PNG")
data_uri = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()

payload = json.dumps({
    "prompt": "在张江摸鱼的资本家猫", "promptId": "p01", "image": data_uri,
}).encode()

req = urllib.request.Request(
    f"{BASE}/api/appraise", data=payload,
    headers={"Content-Type": "application/json"}, method="POST",
)
with urllib.request.urlopen(req, timeout=120) as r:
    res = json.loads(r.read().decode())
print("APPRAISE ->", json.dumps(res, ensure_ascii=False, indent=2))

lot_id = res.get("id")
with urllib.request.urlopen(f"{BASE}/api/lots", timeout=30) as r:
    lots = json.loads(r.read().decode())
print(f"\nLOTS count={lots['count']}")
for l in lots["lots"][:5]:
    print(f"  {l['id']}  {l['price']:>12}  {l['tier']}  {l['bidder']}  | {l['roast']}")
print("\nlot page:", f"{BASE}/lot/{lot_id}")
