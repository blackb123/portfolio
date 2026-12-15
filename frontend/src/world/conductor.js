// Native document scroll is the only source of truth. Every frame the world asks
// "where is the reader?" and rebuilds the same state, forwards or backwards.

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ramp = (v, a, b) => clamp((v - a) / (b - a));
export const smooth = (t) => t * t * (3 - 2 * t);
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Keys are authored as { at: ["sectionId", localProgress], ...channels }.
 * Channels are numbers or number arrays. Between keys we run a cubic Hermite:
 * `hold: true` gives a key zero velocity, so the camera settles there.
 */
export class Track {
  constructor(keys, channels) {
    this.keys = keys;
    this.channels = channels;
    this.x = keys.map((_, i) => i);
    this.out = {};
  }

  measure(sections) {
    this.x = this.keys.map(({ at: [id, p] }) => {
      const s = sections[id];
      return s ? s.top + s.span * p : 0;
    });
    // strictly increasing, whatever the layout does
    for (let i = 1; i < this.x.length; i++) if (this.x[i] <= this.x[i - 1]) this.x[i] = this.x[i - 1] + 1;
  }

  tangent(i, get) {
    const { keys, x } = this;
    if (keys[i].hold || i === 0 || i === keys.length - 1) return 0;
    const a = get(keys[i - 1]);
    const b = get(keys[i]);
    const c = get(keys[i + 1]);
    const l = (b - a) / (x[i] - x[i - 1]);
    const r = (c - b) / (x[i + 1] - x[i]);
    if (l * r <= 0) return 0; // monotone: never overshoot into a wall
    return (2 * l * r) / (l + r);
  }

  sample(y) {
    const { x, keys, out } = this;
    let i = 0;
    while (i < x.length - 2 && y > x[i + 1]) i++;
    const h = x[i + 1] - x[i];
    const t = clamp((y - x[i]) / h);
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    for (const name of this.channels) {
      const v = keys[i][name];
      if (Array.isArray(v)) {
        const dst = (out[name] ??= []);
        for (let k = 0; k < v.length; k++) {
          const get = (key) => key[name][k];
          dst[k] = h00 * get(keys[i]) + h10 * h * this.tangent(i, get) + h01 * get(keys[i + 1]) + h11 * h * this.tangent(i + 1, get);
        }
      } else {
        const get = (key) => key[name];
        out[name] = h00 * get(keys[i]) + h10 * h * this.tangent(i, get) + h01 * get(keys[i + 1]) + h11 * h * this.tangent(i + 1, get);
      }
    }
    return out;
  }
}

/** Section boxes in document space. `span` is the distance scrolled while its sticky stage is pinned. */
export function measureSections(root = document) {
  const vh = window.innerHeight;
  const out = {};
  root.querySelectorAll("[data-chapter]").forEach((el) => {
    const r = el.getBoundingClientRect();
    const top = r.top + window.scrollY;
    out[el.dataset.chapter] = { top, height: r.height, span: Math.max(1, r.height - vh), el };
  });
  return out;
}

export const localProgress = (s, y) => (s ? clamp((y - s.top) / s.span) : 0);
