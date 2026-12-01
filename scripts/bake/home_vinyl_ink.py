"""Build the homepage's stationary paper and moving ink from its six v4 stills.

Run from the repo root with Python, Pillow and NumPy.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

PUBLIC = Path("public")
# Crop origins and sizes in original image pixels, centered on the spindle.
LABELS = [("mobile", 200, 867, 70), ("tablet", 223, 686, 83), ("desktop", 218, 566, 98)]
CELL = 98
atlas = Image.new("RGBA", (6 * CELL, 2 * CELL))

for row, theme in enumerate(("light", "dark")):
    for col, (framing, left, top, size) in enumerate(LABELS):
        still = Image.open(PUBLIC / f"home-desk-{framing}-{theme}-v4.webp").convert("RGB")
        crop = still.crop((left, top, left + size, top + size)).resize((CELL, CELL), Image.Resampling.LANCZOS)
        source = np.asarray(crop, dtype=float)
        # Closing fills thin printed strokes from the surrounding paper, retaining its lighting.
        paper = np.asarray(crop.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(7)), dtype=float)
        y, x = (np.indices((CELL, CELL)) + 0.5 - CELL / 2) / (CELL / 2)
        angle = np.deg2rad(-60 if theme == "light" else 40)
        along = x * np.cos(angle) + y * np.sin(angle)
        across = -x * np.sin(angle) + y * np.cos(angle)
        # Two printed bands flank the spindle. Keep its metal highlight and cast shadow on the still.
        printed = (abs(along) < .65) & (((across > -.44) & (across < -.12)) |
                                       ((across > .15) & (across < .46)))
        depth = np.clip(1 - source[:, :, 0] / np.maximum(paper[:, :, 0], 1), 0, 1)
        printed &= depth > .008
        # Include a gutter of original paper around each repair. At phone sizes,
        # filtering a sparse matte alone would let the old letters bleed through.
        matte = Image.fromarray((255 * printed).astype("uint8")).filter(ImageFilter.MaxFilter(7))
        backing = np.dstack((np.where(printed[:, :, None], paper, source), matte))
        ink = np.zeros((CELL, CELL, 4))
        ink[:, :, 3] = 255 * depth * printed
        for offset, pixels in enumerate((backing, ink)):
            atlas.paste(Image.fromarray(pixels.round().astype("uint8")), ((2 * col + offset) * CELL, row * CELL))

atlas.save(PUBLIC / "home-vinyl-ink-v1.webp", lossless=True, method=6)
