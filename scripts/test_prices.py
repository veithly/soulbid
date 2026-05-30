#!/usr/bin/env python3
"""Sanity-check appraisal pricing spread.
Builds drawings of increasing quality and posts each to the running dev server
(/api/appraise), printing the returned price/tier/roast. Expect a spread, NOT
everything pinned to ¥0.1 or ¥99,999,999.
Run dev server first: npm run dev  (uses .env.local for the MiMo key).
"""
import io, json, base64, urllib.request, urllib.error
from PIL import Image, ImageDraw

ENDPOINT = "http://localhost:3000/api/appraise"


def png_data_uri(img: Image.Image) -> str:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


def blank():
    return Image.new("RGB", (480, 480), "white")


def scribble():
    img = Image.new("RGB", (480, 480), "white")
    d = ImageDraw.Draw(img)
    d.line([60, 200, 300, 260, 180, 380, 360, 120], fill="black", width=6)
    return img


def crude_house():
    img = Image.new("RGB", (480, 480), "white")
    d = ImageDraw.Draw(img)
    d.rectangle([150, 230, 330, 390], outline="black", width=6)
    d.polygon([(130, 230), (240, 130), (350, 230)], outline="black")
    d.rectangle([220, 300, 270, 390], outline="black", width=5)
    d.ellipse([380, 40, 440, 100], outline="black", width=5)
    return img


def detailed_scene():
    img = Image.new("RGB", (480, 480), "white")
    d = ImageDraw.Draw(img)
    # house
    d.rectangle([120, 250, 300, 400], outline="black", width=6)
    d.polygon([(100, 250), (210, 150), (320, 250)], outline="black", width=6)
    d.rectangle([180, 320, 230, 400], outline="black", width=4)  # door
    d.rectangle([135, 275, 175, 315], outline="black", width=4)  # window
    d.rectangle([245, 275, 285, 315], outline="black", width=4)  # window
    # tree
    d.rectangle([350, 300, 375, 400], fill="black")
    d.ellipse([320, 230, 405, 315], outline="black", width=6)
    # sun + rays
    d.ellipse([380, 40, 440, 100], outline="black", width=5)
    for x0, y0, x1, y1 in [(410, 10, 410, 35), (445, 70, 470, 70), (375, 70, 350, 70)]:
        d.line([x0, y0, x1, y1], fill="black", width=4)
    # clouds
    d.ellipse([60, 60, 160, 110], outline="black", width=4)
    d.ellipse([110, 45, 200, 95], outline="black", width=4)
    # stick person
    d.ellipse([40, 300, 75, 335], outline="black", width=4)
    d.line([57, 335, 57, 390], fill="black", width=4)
    d.line([57, 350, 35, 375], fill="black", width=4)
    d.line([57, 350, 80, 375], fill="black", width=4)
    return img


CASES = [
    ("空白画布", "在张江摸鱼的资本家猫", blank()),
    ("一团乱涂", "周一早上灵魂出窍的打工人", scribble()),
    ("潦草房子", "我的家", crude_house()),
    ("用心场景", "我的家", detailed_scene()),
]


def appraise(prompt: str, img: Image.Image):
    payload = {"prompt": prompt, "promptId": "test", "image": png_data_uri(img)}
    req = urllib.request.Request(
        ENDPOINT,
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read().decode())


if __name__ == "__main__":
    print(f"{'画作':<10}{'落槌价':>16}  {'段位':<8} {'来源':<8} 点评")
    print("-" * 80)
    for name, prompt, img in CASES:
        try:
            d = appraise(prompt, img)
            price = d.get("price")
            print(f"{name:<10}{('¥'+format(price, ',')):>16}  {str(d.get('tier')):<8} {str(d.get('source')):<8} {d.get('roast')}")
        except urllib.error.HTTPError as e:
            print(f"{name:<10} HTTP {e.code}: {e.read().decode()[:200]}")
        except Exception as e:
            print(f"{name:<10} ERROR: {e}")
