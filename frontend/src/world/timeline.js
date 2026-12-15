import * as THREE from "three";
import { H } from "./container";
import { MURALS } from "./murals";
import { deckTop, hullNormal, hullPoint, YEAR_STEP, YEAR_Y0 } from "./port";

// The whole film, as data. One port, one day, one unbroken camera move.

/** Where each open container stands, and how the camera meets it (local to the box). */
export const STATIONS = {
  ticketflow: { pos: [22, 0, 13], ry: 0.42, color: "ochre", code: "BRDU 202 401", cam: [1.6, 1.85, 9.2], look: [0, 1.2, 0] },
  "web-radio": { pos: [-3, 3 * (H + 0.02), 36], ry: Math.PI + 0.3, color: "teal", code: "BRDU 202 502", cam: [-1.6, 1.5, 12.6], look: [0, 3.1, 0] },
  "school-management": { pos: [-31, 1.36, 13], ry: -0.22, color: "sage", code: "BRDU 202 303", cam: [-2.1, 0.5, 9.2], look: [0, 1.12, 0] },
  "online-exam": { pos: [-27, 0, 57], ry: Math.PI, color: "cream", code: "BRDU 202 404", cam: [0.5, 2.1, 9], look: [0, 1.25, 0] },
  "voice-agent": { pos: [-58, 12.2, 11], ry: 0.18, color: "navy", code: "BRDU 202 405", dark: true, cam: [2.4, -2.1, 10.4], look: [0, 1.5, 0] },
  "ai-slides": { pos: [-64, deckTop(2), -15], ry: 0.3, color: "oxblood", code: "BRDU 202 506", cam: [-1.6, 2.5, 9.6], look: [0, 1.2, 0] },
};

export const INDEX_BOXES = [
  { slug: "drive-automation", color: "sky", code: "BRDU 202 407", at: [0, 1] },
  { slug: "inventory", color: "sage", code: "BRDU 202 308", at: [1, 1] },
  { slug: "support-chatbot", color: "ochre", code: "BRDU 202 509", at: [0, 0] },
  { slug: "workflow-tool", color: "navy", code: "BRDU 202 510", at: [1, 0] },
];
export const INDEX_POS = [-79, 0, 12.5];
export const PAD = [-100, 0, 14];
export const YEARS = ["2020", "2021", "2022", "2023", "2024", "2025"];

const v = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
export function local(st, p) {
  v.set(...p).applyAxisAngle(UP, st.ry);
  return [v.x + st.pos[0], v.y + st.pos[1], v.z + st.pos[2]];
}

const R = 0.145; // subject sits right of centre, copy on the left
const station = (slug, { shift = [R, 0], fov = 38, drift = 0.45, m } = {}) => {
  const s = STATIONS[slug];
  const c = s.cam;
  const key = (at, cam, extra) => ({ at: [slug, at], cam: local(s, cam), look: local(s, s.look), fov, shift, m, ...extra });
  return [
    key(0.14, [c[0] - drift, c[1] + 0.1, c[2] + 0.7], {}),
    key(0.86, [c[0] + drift, c[1], c[2] - 0.5], {}),
  ];
};

/** Out on the river, drifting past the murals one by one. */
const muralKeys = () =>
  Object.entries(MURALS).flatMap(([slug, s], i) => {
    const key = (at, dx, dz, tod) => ({
      at: [slug, at],
      cam: local(s, [s.cam[0] + dx, s.cam[1], s.cam[2] + dz]),
      look: local(s, [s.look[0] + dx * 0.35, s.look[1], 0]),
      fov: 38,
      shift: [0.165, 0],
      tod,
      m: { back: 1.82, fov: 46, shift: [0, 0.23] },
    });
    // local +x is upstream, so the drift runs from +x to -x
    return [key(0.1, 0.7, 0.6, 0.322 + i * 0.002), key(0.9, -0.7, -0.4, 0.323 + i * 0.002)];
  });
const LIVE = Object.keys(MURALS);

const yearKeys = () =>
  YEARS.map((_, i) => {
    const y = YEAR_Y0 + i * YEAR_STEP;
    const p = hullPoint(52, y);
    const n = hullNormal(52, y);
    // stand off along the hull normal, flattened so we never go under water
    const cam = p.clone().addScaledVector(new THREE.Vector3(n.x * 0.9 + 0.12, n.y * 0.35, n.z).normalize(), 10.4);
    return {
      at: ["journey", 0.06 + (i / 5) * 0.86],
      cam: [cam.x, Math.max(-1.9, cam.y + 0.5), cam.z],
      look: [p.x, p.y + 0.15, p.z],
      fov: 38,
      shift: [R, 0],
      tod: 0.2 + i * 0.024,
    };
  });

const raw = () => {
  const ix = INDEX_POS;
  return [
    // through the lens: the port waits, then we are in it
    { at: ["top", 0], cam: [128, 15, 50], look: [10, 13, -2], fov: 36, shift: [0, 0], tod: 0, hold: true },
    { at: ["top", 1], cam: [124, 11.5, 22], look: [14, 13, -8], fov: 38, shift: [0, 0], tod: 0.02 },
    // swing round the bow: river, sunrise and Mount Cameroon on the right, where the words are
    { at: ["about", 0.08], cam: [118, 8.5, -20], look: [40, 12, -20], fov: 42, shift: [-0.24, 0], tod: 0.04 },
    { at: ["about", 0.62], cam: [108, 5, -37], look: [46, 11, -20], fov: 42, shift: [-0.25, 0], tod: 0.08 },
    { at: ["about", 1], cam: [88, 2.2, 2], look: [50, 5, -11], fov: 40, shift: [0.08, 0], tod: 0.15 },
    ...yearKeys(),
    // round the corner of the quay: the whole gallery, mirrored in the river
    { at: [LIVE[0], -0.42], cam: [84, 8.5, -8], look: [47, 5, 50], fov: 44, shift: [0.04, -0.03], tod: 0.321, m: { back: 1, fov: 62, shift: [0, 0.05] } },
    ...muralKeys(),
    // up and over the yard, back to the quay
    { at: [LIVE.at(-1), 1.32], cam: [58, 30, 118], look: [6, 6, 56], fov: 46, shift: [0.04, 0], tod: 0.338, m: { back: 1, fov: 60, shift: [0, 0] } },
    { at: ["ticketflow", -0.2], cam: [39, 15, 44], look: [22, 3, 14], fov: 42, shift: [0.1, 0], tod: 0.339, m: { back: 1, fov: 56, shift: [0, 0.1] } },
    ...station("ticketflow").map((k, i) => ({ ...k, tod: 0.34 + i * 0.02 })),
    // out between the crane's legs, then along the landside rail
    { at: ["ticketflow", 1.15], cam: [27.5, 4.6, 28.5], look: [8, 5, 26], fov: 40, shift: [R / 2, 0], tod: 0.37 },
    { at: ["web-radio", -0.22], cam: [15, 8.6, 28.6], look: [-2, 9.4, 33], fov: 42, shift: [R / 2, 0], tod: 0.38 },
    ...station("web-radio", { fov: 44, shift: [R, -0.02] }).map((k, i) => ({ ...k, tod: 0.4 + i * 0.02 })),
    ...station("school-management").map((k, i) => ({ ...k, tod: 0.46 + i * 0.02 })),
    { at: ["online-exam", -0.25], cam: [-28.5, 5.5, 31], look: [-27, 2.5, 50], fov: 42, shift: [R / 2, 0], tod: 0.5 },
    ...station("online-exam").map((k, i) => ({ ...k, tod: 0.52 + i * 0.02 })),
    { at: ["voice-agent", -0.32], cam: [-36, 18, 39], look: [-50, 12, 18], fov: 42, shift: [R / 2, 0], tod: 0.56 },
    ...station("voice-agent").map((k, i) => ({ ...k, tod: 0.58 + i * 0.02 })),
    { at: ["ai-slides", -0.2], cam: [-64.2, 19, 8.5], look: [-64.5, 17, -14], fov: 42, shift: [R / 2, 0], tod: 0.62 },
    ...station("ai-slides").map((k, i) => ({ ...k, tod: 0.64 + i * 0.02 })),
    // four smaller boxes, stacked on the quay
    { at: ["index", -0.2], cam: [-73, 17, 12], look: [-79, 7, -6], fov: 42, shift: [R / 2, 0], tod: 0.68 },
    { at: ["index", 0.15], cam: [ix[0] + 1.4, 3.5, 34], look: [ix[0], 2.75, ix[2]], fov: 40, shift: [0.2, 0], tod: 0.69 },
    { at: ["index", 0.85], cam: [ix[0] - 0.6, 3.3, 33.2], look: [ix[0], 2.75, ix[2]], fov: 40, shift: [0.2, 0], tod: 0.7 },
    // straight up: the yard is a plan
    { at: ["stack", 0.12], cam: [-40, 108, 61.5], look: [-40, 0, 57], fov: 38, shift: [0.19, 0], tod: 0.7, m: { cam: [-40, 238, 64], fov: 40 } },
    { at: ["stack", 0.88], cam: [-40, 102, 61.5], look: [-40, 0, 57], fov: 38, shift: [0.19, 0], tod: 0.72, m: { cam: [-40, 230, 64], fov: 40 } },
    // your container
    { at: ["process", 0.03], cam: [-96.4, 8.2, 25.5], look: [-100, 0, 14], fov: 38, shift: [R, 0.02], tod: 0.76, m: { back: 1.5, fov: 52 } },
    { at: ["process", 0.3], cam: [-97, 3.6, 26.5], look: [-100, 1.3, 14], fov: 38, shift: [R, 0], tod: 0.79, m: { back: 1.6, fov: 50 } },
    { at: ["process", 0.6], cam: [-94.6, 2.5, 25.4], look: [-100, 1.35, 14], fov: 38, shift: [R, 0], tod: 0.82, m: { back: 1.7, fov: 50 } },
    { at: ["process", 0.8], cam: [-95.6, 2.2, 26.8], look: [-100, 1.9, 14], fov: 40, shift: [R, 0], tod: 0.845, m: { back: 1.6, fov: 52 } },
    { at: ["process", 0.9], cam: [-97.5, 2.6, 33], look: [-100, 12.5, 14], fov: 44, shift: [0.12, 0], tod: 0.87, m: { back: 1, fov: 60, shift: [0, 0.14] } },
    { at: ["process", 1], cam: [-99, 4.4, 37], look: [-100, 24, 11], fov: 46, shift: [0.1, 0], tod: 0.89, m: { back: 1, fov: 58, shift: [0, 0.14] } },
    // dusk: she sails, with one red box on the stern
    { at: ["contact", 0.12], cam: [-128, 22, 20], look: [-98, 20, -8], fov: 44, shift: [0.06, 0], tod: 0.93, m: { shift: [0, 0] } },
    { at: ["contact", 0.48], cam: [-160, 10, -20], look: [-70, 13, -16], fov: 40, shift: [0.2, -0.06], tod: 0.975, m: { fov: 52, shift: [0.02, 0.15] } },
    { at: ["contact", 1], cam: [-163, 7, -27], look: [-40, 14, -17], fov: 38, shift: [0.2, -0.06], tod: 1, hold: true, m: { fov: 44, shift: [0.02, 0.15] } },
  ];
};

/** Tall screens pull back and lift the subject above the copy. */
export function buildKeys(mobile) {
  return raw().map(({ m, ...k }) => {
    const key = { hold: false, ...k };
    if (!mobile) return key;
    const id = k.at[0];
    const wide = id === "top" || id === "about" || id === "contact";
    const { back = wide ? 1 : 1.75, fov = k.fov + (wide ? 14 : 6), shift = wide ? [0, -0.1] : [0, 0.2], ...rest } = m ?? {};
    const cam = k.cam.map((c, i) => k.look[i] + (c - k.look[i]) * back);
    cam[1] = Math.max(k.cam[1] < 0 ? -1.9 : 1.2, cam[1]);
    return { ...key, cam, fov, shift, ...rest };
  });
}
export const CHANNELS = ["cam", "look", "fov", "shift", "tod"];
