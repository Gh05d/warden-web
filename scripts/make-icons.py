#!/usr/bin/env python3
"""Draws the app icon (orange dumbbell on #111111, rectangles only) into public/.

The dumbbell stays inside the inner 60 % of the canvas, so the maskable crop and the
iOS corner rounding never cut it. All outputs are opaque RGB.
Run: python3 scripts/make-icons.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

BG = '#111111'
FG = '#FF9800'
OUT = Path(__file__).resolve().parent.parent / 'public'

# Shapes on a 100 x 100 grid, all within 20..80 (the inner 60 %), symmetric about the centre.
# (x0, y0, x1, y1)
SHAPES = [
    (20, 46, 80, 54),  # bar, its ends stick out past the plates
    (23, 36, 29, 64),  # small outer plate, left
    (31, 27, 38, 73),  # big inner plate, left
    (62, 27, 69, 73),  # big inner plate, right
    (71, 36, 77, 64),  # small outer plate, right
]


def draw(size: int, margin: float = 0) -> Image.Image:
    """`margin` (0..20) crops that much of the 100-grid off every side, so the dumbbell fills more of the image."""
    img = Image.new('RGB', (size, size), BG)
    d = ImageDraw.Draw(img)
    s = size / (100 - 2 * margin)
    for x0, y0, x1, y1 in SHAPES:
        d.rectangle([round((x0 - margin) * s), round((y0 - margin) * s), round((x1 - margin) * s) - 1, round((y1 - margin) * s) - 1], fill=FG)
    return img


def main() -> None:
    OUT.mkdir(exist_ok=True)
    for name, size in (('icon-192.png', 192), ('icon-512.png', 512), ('apple-touch-icon.png', 180)):
        draw(size).save(OUT / name, optimize=True)
        print(f'{name}: {size} px')
    # Browser tab icon: no safe zone needed there, so the dumbbell goes almost edge to edge.
    draw(64, margin=14).save(OUT / 'favicon.png', optimize=True)
    print('favicon.png: 64 px')


if __name__ == '__main__':
    main()
