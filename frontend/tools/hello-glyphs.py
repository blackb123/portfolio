"""Outlines for the solid letters of /hello. Needs fonttools, brotli and skia-pathops.
Run: python tools/hello-glyphs.py <JetBrainsMono-Bold.ttf>
Writes src/hello/glyphs.json, with cap height = 1 for every face."""
import json, sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.basePen import BasePen
from fontTools.ttLib.removeOverlaps import removeOverlaps

class Rec(BasePen):
    def __init__(self, gs, k): super().__init__(gs); self.k = k; self.out = []
    def p(self, *pts): return [round(v * self.k, 4) for pt in pts for v in pt]
    def _moveTo(self, a): self.out.append(["M", *self.p(a)])
    def _lineTo(self, a): self.out.append(["L", *self.p(a)])
    def _qCurveToOne(self, a, b): self.out.append(["Q", *self.p(a, b)])
    def _curveToOne(self, a, b, c): self.out.append(["C", *self.p(a, b, c)])
    def _closePath(self): self.out.append(["Z"])

def grab(font, chars):
    gs, cmap = font.getGlyphSet(), font.getBestCmap()
    k = 1 / font["OS/2"].sCapHeight
    res = {}
    for ch in chars:
        g = gs[cmap[ord(ch)]]; pen = Rec(gs, k); g.draw(pen)
        res[ch] = {"w": round(g.width * k, 4), "d": pen.out}
    return res

display = instancer.instantiateVariableFont(TTFont("public/fonts/archivo-latin.woff2"), {"wght": 850, "wdth": 100})
mono = TTFont(sys.argv[1])
removeOverlaps(mono, ["eight", "nine", "g", "a", "r", "t", "y", "v", "i"])  # crossing outlines cannot be extruded
json.dump({"display": grab(display, "BRADEMY"), "mono": grab(mono, "gravity=-9.8;")}, open("src/hello/glyphs.json", "w"), separators=(",", ":"))
