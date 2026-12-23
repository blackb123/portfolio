// Where everything stands in the white room. Shared by the page and by the physics bake.
export const LETTER = { size: 2, depth: 0.9 };
const GAP = 0.05;

/** The name as two stacked rows: EMERY on the floor, BRAD on its shoulders. */
export function layout(face) {
  return ["EMERY", "BRAD"].flatMap((word, row) => {
    const items = [...word].map((ch) => {
      const xs = [];
      const ys = [];
      for (const c of face[ch].d)
        for (let i = 1; i < c.length; i += 2) {
          xs.push(c[i]);
          ys.push(c[i + 1]);
        }
      return { ch, d: face[ch].d, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    });
    const total = items.reduce((s, i) => s + (i.x1 - i.x0), 0) + GAP * (items.length - 1);
    // both rows are set to the same width, like a printed block
    const k = row ? 1.0 : 1;
    let x = -total / 2;
    return items.map((i) => {
      const w = i.x1 - i.x0;
      const out = {
        ch: i.ch,
        d: i.d,
        row,
        size: LETTER.size * k,
        depth: LETTER.depth,
        cx: ((i.x0 + i.x1) / 2) * LETTER.size,
        cy: ((i.y0 + i.y1) / 2) * LETTER.size,
        x: (x + w / 2) * LETTER.size,
        y: (row + 0.5) * LETTER.size,
      };
      x += w + GAP;
      return out;
    });
  });
}

export const CURSOR = { x: 4.75, w: 0.5, h: 1.15, d: 0.5 };

// The projects are laid like bricks behind the name, first the bottom row, then the ones on top
const [W, H] = [4.85, 3.03];
const brick = (slug, x, row) => ({ slug, x, y: (row + 0.5) * (H + 0.02), z: -3.6, w: W, h: H, d: 0.5 });
export const SCREENS = [
  brick("eluvin-1", 0, 0),
  brick("neanx-1", 4.9, 0),
  brick("byn-1", 9.8, 0),
  brick("logis-1", 0, 1),
  brick("vendeo-1", 4.9, 1),
  brick("nems-2", 9.8, 1),
  brick("mangwa-1", 2.45, 2),
  brick("delivery-1", 7.35, 2),
];
export const TILES = { nx: 21, nz: 13, size: 1.2, h: 0.12, z: -1 };
