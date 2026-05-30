#!/usr/bin/env python3
"""Remove chroma green from generated button assets and crop transparent PNGs."""

from __future__ import annotations

import os
from dataclasses import dataclass

import numpy as np
from PIL import Image


ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(ROOT, "public", "art", "button-sources")
DEST_DIR = os.path.join(ROOT, "public", "art", "buttons")
PAD = 24


@dataclass
class Asset:
    source: str
    outputs: tuple[str, ...]
    split: bool = False


ASSETS = (
    Asset("button-primary-green.png", ("button-primary.png",)),
    Asset("button-secondary-green.png", ("button-secondary.png",)),
    Asset(
        "button-compact-sheet-green.png",
        ("button-icon.png", "button-pill.png", "button-toolbar.png"),
        split=True,
    ),
)


def remove_green(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    arr = np.array(rgba).astype(np.int16)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]

    green_bg = (g > 70) & (g > r * 1.22 + 18) & (g > b * 1.18 + 18)
    dark_green_bg = (g > 34) & (g > r * 1.35 + 10) & (g > b * 1.35 + 10)
    bg = green_bg | dark_green_bg

    arr[..., 3] = np.where(bg, 0, arr[..., 3])

    # Despill any leftover antialiased green edge pixels without touching cyan panels.
    alpha = arr[..., 3] > 0
    spill = alpha & (g > r + 18) & (g > b + 18)
    arr[..., 1] = np.where(spill, np.maximum(r, b), g)

    return Image.fromarray(np.clip(arr, 0, 255).astype("uint8"), "RGBA")


def crop_alpha(img: Image.Image, pad: int = PAD) -> Image.Image:
    bbox = img.getchannel("A").getbbox()
    if not bbox:
        return img
    left, top, right, bottom = bbox
    left = max(0, left - pad)
    top = max(0, top - pad)
    right = min(img.width, right + pad)
    bottom = min(img.height, bottom + pad)
    return img.crop((left, top, right, bottom))


def split_by_x(img: Image.Image, expected: int) -> list[Image.Image]:
    alpha = np.array(img.getchannel("A"))
    columns = np.where((alpha > 20).any(axis=0))[0]
    if len(columns) == 0:
        return []

    groups: list[tuple[int, int]] = []
    start = int(columns[0])
    prev = int(columns[0])
    for col in columns[1:]:
        col = int(col)
        if col - prev > 32:
            groups.append((start, prev + 1))
            start = col
        prev = col
    groups.append((start, prev + 1))

    groups = sorted(groups, key=lambda item: item[0])
    if len(groups) != expected:
        raise RuntimeError(f"expected {expected} button groups, got {len(groups)}")

    parts = []
    for left, right in groups:
        section = img.crop((max(0, left - PAD), 0, min(img.width, right + PAD), img.height))
        parts.append(crop_alpha(section))
    return parts


def main() -> None:
    os.makedirs(DEST_DIR, exist_ok=True)

    for asset in ASSETS:
        src = os.path.join(SRC_DIR, asset.source)
        cut = remove_green(Image.open(src))

        if asset.split:
            parts = split_by_x(cut, len(asset.outputs))
        else:
            parts = [crop_alpha(cut)]

        for output, part in zip(asset.outputs, parts):
            dest = os.path.join(DEST_DIR, output)
            part.save(dest)
            print(f"OK {output:24s} {part.width}x{part.height}")


if __name__ == "__main__":
    main()
