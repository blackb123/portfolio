import * as THREE from "three";

const FACE = "Archivo";
let aniso = 4;
export const setAnisotropy = (n) => (aniso = Math.min(8, n));

/** Canvas lettering needs the real font first; the wide cut gives containers their voice. */
export async function loadLettering() {
  if (!document.fonts?.load) return;
  await Promise.race([
    Promise.all([document.fonts.load(`800 expanded 64px "${FACE}"`, "BRAD"), document.fonts.load(`600 64px "${FACE}"`, "BRAD")]),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
}

export function canvasTexture(w, h, draw, { srgb = true, mip = true } = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.generateMipmaps = mip;
  if (!mip) t.minFilter = THREE.LinearFilter;
  t.userData = { ctx, redraw: (fn) => (fn(ctx, w, h), (t.needsUpdate = true)) };
  return t;
}

export function setFont(ctx, size, { weight = 800, stretch = "expanded" } = {}) {
  ctx.font = `${weight} ${size}px "${FACE}", "Arial", sans-serif`;
  if ("fontStretch" in ctx) ctx.fontStretch = stretch;
}

/** Largest size at which `text` fits `max`. */
export function fitFont(ctx, text, max, start, opts) {
  let s = start;
  setFont(ctx, s, opts);
  const w = ctx.measureText(text).width;
  if (w > max) s = (s * max) / w;
  setFont(ctx, s, opts);
  return s;
}

const luminance = (hex) => {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
};
export const inkOn = (hex) => (luminance(hex) > 0.3 ? "#1b1d1e" : "#f3efe6");

/** Side panel of a container: name, ISO 6346 number, size-type code. */
export function sideTexture({ color, title, code, check }) {
  return canvasTexture(2048, 840, (c, w, h) => {
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
    const ink = inkOn(color);
    c.fillStyle = ink;
    c.textBaseline = "alphabetic";
    c.textAlign = "left";
    const size = fitFont(c, title, w - 170, 330);
    c.fillText(title, 80, h / 2 + size * 0.36);
    setFont(c, 62, { weight: 700, stretch: "normal" });
    c.textAlign = "right";
    c.fillText(code, w - 150, 120);
    c.lineWidth = 5;
    c.strokeStyle = ink;
    const bw = 58;
    c.strokeRect(w - 80 - bw, 120 - 54, bw, 66);
    c.textAlign = "center";
    c.fillText(String(check), w - 80 - bw / 2, 120);
    c.textAlign = "right";
    setFont(c, 44, { weight: 600, stretch: "normal" });
    c.fillText("22G1", w - 80, 190);
    c.textAlign = "left";
    c.fillText("BRADSTUDIO  DOUALA", 84, h - 70);
  });
}

/** ISO 6346 check digit, the real algorithm: 2^i weighted sum, mod 11, mod 10. */
export function checkDigit(code) {
  const s = code.replace(/\s/g, "");
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const ch = s[i];
    let n;
    if (ch >= "0" && ch <= "9") n = +ch;
    else {
      n = ch.charCodeAt(0) - 55;
      n += Math.floor((n - 1) / 10); // the standard skips 11, 22 and 33
    }
    sum += n * 2 ** i;
  }
  return (sum % 11) % 10;
}

export function label(text, { w = 1024, h = 256, color = "#f3efe6", size = 220, weight = 800, stretch = "expanded", align = "center" } = {}) {
  return canvasTexture(w, h, (c) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = "middle";
    fitFont(c, text, w - 20, size, { weight, stretch });
    c.fillText(text, align === "center" ? w / 2 : 10, h / 2 + 6);
  });
}
