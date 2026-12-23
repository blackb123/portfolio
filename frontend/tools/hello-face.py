"""The face made of code, as a still picture for the entry screen. Needs Pillow, numpy, fonttools and brotli.
Run from frontend/: python tools/hello-face.py
Same size and framing as public/world/portrait.webp, so both halves of the face line up."""
import io
import numpy as np
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from PIL import Image, ImageDraw, ImageFont

W, H, CELL = 1400, 980, 10
src = Image.open("public/world/portrait.webp").convert("RGBA").resize((W, H), Image.LANCZOS)
a = np.asarray(src).astype(float) / 255
tone = np.clip(a[..., 1] ** 0.86, 0, 1) * (a[..., 3] > 0.8)
def cells(n):
    small = Image.fromarray((tone * 255).astype("uint8")).resize((W // n, H // n), Image.BOX)
    return np.asarray(small.resize((W, H), Image.NEAREST)).astype(float) / 255
code = "".join(open("src/hello/HelloWorld.js", encoding="utf-8").read().split())
layer = Image.new("L", (W, H)); d = ImageDraw.Draw(layer)
ttf = instancer.instantiateVariableFont(TTFont("public/fonts/jetbrains-mono-latin.woff2"), {"wght": 700}); ttf.flavor = None
raw = io.BytesIO(); ttf.save(raw); raw.seek(0); font = ImageFont.truetype(raw, 13)
for j in range(H // CELL):
    for i in range(W // CELL):
        d.text((i * CELL + 5, j * CELL + 5), code[(j * (W // CELL) + i) % len(code)], 255, font=font, anchor="mm")
glyph = np.asarray(layer).astype(float) / 255
light = np.clip(cells(5) * 0.62 + glyph * cells(CELL) * 0.6, 0, 1)
rgb = np.stack([light * c for c in (0.96, 0.955, 0.93)], -1)
out = np.dstack([rgb, (a[..., 3] > 0.8)])
Image.fromarray((out * 255).astype("uint8"), "RGBA").save("public/hello/face.webp", quality=72, method=6)
