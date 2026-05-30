#!/usr/bin/env python3
"""Cut out flat-green-background prop renders into transparent PNGs.

Pipeline per asset: rembg(u2net) matte -> green-spill defringe -> autocrop -> save.
Source: generated `asset-*.png` (flat #00B140 background).
Dest:   <repo>/public/art/<name>.png  (transparent, content-cropped)
"""
import sys
import glob
import os
import numpy as np
from PIL import Image
from rembg import remove, new_session

SRC_DIR = r"C:/Users/Ricky/.cursor/projects/c-Users-Ricky-Documents-Project-Vibe4Game/assets"
DEST_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "art")
PAD = 16  # transparent padding around content after autocrop

os.makedirs(DEST_DIR, exist_ok=True)
session = new_session("u2net")

sources = sorted(glob.glob(os.path.join(SRC_DIR, "asset-*.png")))
if not sources:
    print("No asset-*.png found in", SRC_DIR)
    sys.exit(1)

def defringe_green(rgba: Image.Image) -> Image.Image:
    """Neutralize green spill on edges: where green dominates, clamp G to max(R,B)."""
    arr = np.array(rgba).astype(np.int16)
    r, g, b, a = arr[..., 0], arr[..., 1], arr[..., 2], arr[..., 3]
    mask = (g > r + 10) & (g > b + 10) & (a > 0)
    arr[..., 1] = np.where(mask, np.maximum(r, b), g)
    return Image.fromarray(np.clip(arr, 0, 255).astype("uint8"), "RGBA")

def autocrop(rgba: Image.Image, pad: int) -> Image.Image:
    alpha = rgba.split()[-1]
    bbox = alpha.getbbox()
    if not bbox:
        return rgba
    l, t, r, b = bbox
    l = max(0, l - pad); t = max(0, t - pad)
    r = min(rgba.width, r + pad); b = min(rgba.height, b + pad)
    return rgba.crop((l, t, r, b))

manifest = []
for src in sources:
    name = os.path.basename(src)[len("asset-"):]  # strip prefix
    dest = os.path.join(DEST_DIR, name)
    img = Image.open(src).convert("RGBA")
    cut = remove(img, session=session)            # u2net matte -> RGBA w/ alpha
    cut = defringe_green(cut)
    cut = autocrop(cut, PAD)
    cut.save(dest)
    manifest.append((name, cut.width, cut.height))
    print(f"OK  {name:22s} {cut.width}x{cut.height}")

print("\nDONE ->", DEST_DIR)
for n, w, h in manifest:
    print(f"  {n}\t{w}x{h}")
