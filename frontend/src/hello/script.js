// The whole story on one ruler. Every number is a scroll position, in screens.
import { TOUR, turn } from "./places";

export const LENGTH = 49.2;

/** When each year, and each project, stands in the middle of the screen. */
export const YEARS = [2020, 2021, 2022, 2023, 2024, 2025, 2026].map((year, i) => ({ year, at: 21.4 + i * 0.79 }));
export const STOPS = TOUR.slugs.map((slug, i) => ({ slug, at: 27.9 + (i * 7) / turn.last }));

/** Where one world replaces another. Every cut hides behind something: big pixels, a screen, a red key. */
export const CUT = { game: 20.75, tour: 26.3, dive: 36.12, keys: 39.7, lens: 44.62 };

export const LINES = [
  { from: 0.12, to: 0.62, code: 'hello("world")' },
  { from: 3.45, to: 3.85, code: "light.on()" },
  { from: 5.0, to: 5.4, code: "gravity = 9.8" },
  { from: 6.75, to: 7.15, code: "projects.forEach(build)" },
  { from: 8.75, to: 9.15, code: "gravity = -9.8" },
  { from: 13.9, to: 13.92, code: "gravity = 9.8" },
  { from: 14.5, to: 14.85, code: "world.fix()" },
  { from: 20.0, to: 20.35, code: "year = 2020" },
  ...YEARS.slice(1).map(({ at }) => ({ from: at - 0.6, to: at - 0.42, code: "year++" })),
  { from: 26.7, to: 27.1, code: "projects.map(open)" },
  { from: 35.25, to: 35.5, code: "onClick()" },
  { from: 37.35, to: 37.65, code: "POST /orders" },
  { from: 38.5, to: 38.8, code: "INSERT INTO orders" },
  { from: 39.75, to: 40.05, code: "import skills" },
  { from: 43.55, to: 43.85, code: "deploy()" },
  { from: 47.55, to: 47.85, code: "yourIdea = " },
];
export const CUE = { light: 3.9, drop: 5.45, crash: 9.2, heal: 18.85, done: 20.2 };
export const FIX = { minus: [13.85, 14.05], tiles: [15.6, 16.7], letters: [16.6, 17.6], screens: [17.6, 18.5], dim: [18.55, 18.85] };

/** Text blocks: `at` is where the block's middle meets the middle of the screen. */
export const BEATS = [
  { id: "hello", at: 2.45 },
  { id: "empty", at: 4.5 },
  { id: "rules", at: 6.2 },
  { id: "projects", at: 7.95 },
  { id: "error", at: 9.8 },
  { id: "found", at: 13.2 },
  ...[0, 1, 2, 3, 4].map((i) => ({ id: `fix${i + 1}`, kind: "fix", n: i, at: 15.3 + i })),
  ...YEARS.map(({ year, at }) => ({ id: `y${year}`, kind: "year", at })),
  ...STOPS.map(({ slug, at }) => ({ id: slug, kind: "project", slug, at })),
  { id: "interface", at: 36.95 },
  { id: "server", at: 38.05 },
  { id: "database", at: 39.15 },
  { id: "front", kind: "skills", n: 0, at: 41 },
  { id: "back", kind: "skills", n: 1, at: 42 },
  { id: "ship", kind: "skills", n: 2, at: 43 },
  { id: "live", at: 46.7 },
  { id: "idea", kind: "idea", at: LENGTH },
];

/* ---- the camera: cam, look, shift (part of the screen the subject moves right), roll in degrees.
   `m` holds what changes on a phone held upright. */
const k = (at, cam, look, shift = [0, 0], roll = 0, m) => ({ at: ["all", at], cam, look, shift, roll, m });
const R = 0.18;

const room = [
  k(0, [0, 3.1, 16], [0, 3.1, 0]),
  k(1.3, [0, 3.1, 13.5], [0, 3.1, 0]),
  k(2.0, [1, 3.6, 9.9], [0.1, 3.5, 0], [R, 0], 0, { cam: [0.6, 3.5, 16], look: [-0.15, 3.5, 0], shift: [0, 0.2] }),
  k(2.8, [-1, 3.5, 9.5], [0.1, 3.5, 0], [R, 0], 0, { cam: [-0.8, 3.5, 15.5], look: [-0.15, 3.5, 0], shift: [0, 0.2] }),
  k(3.5, [0, 4.6, 21], [0.3, 5, 0], [R, 0]),
  k(4.6, [-2.6, 2.2, 21], [0.3, 4.8, 0], [R, 0]),
  k(5.4, [-3.4, 1.3, 20], [0.3, 3.4, 0], [R, 0]),
  k(6.2, [-1, 1.7, 19.5], [0.7, 2.4, 0], [R, 0], 0, { cam: [-1, 2.4, 46], shift: [0, 0.14] }),
  k(6.8, [0.4, 2.8, 22.5], [1.6, 3, -1], [R, 0], 0, { cam: [0.6, 3.6, 50], shift: [0, 0.14] }),
  k(7.9, [1.2, 5, 25], [3.5, 4, -2], [0.17, 0], 0, { shift: [0, 0.14], cam: [2.6, 6, 56], look: [2.3, 4, -2] }),
  k(8.75, [0.6, 2.6, 20.5], [2, 3.6, 0]),
  k(9.2, [0.4, 2, 19], [1.8, 3.7, 0], [0, 0], 0, { cam: [1, 3, 42] }),
  k(9.7, [1.4, 3.4, 22], [1, 5, 0], [0.12, 0], -5, { cam: [1, 4, 42], shift: [0, 0.13] }),
  k(10.7, [-2.4, 6.6, 15], [0.6, 6.4, -6], [0.1, 0], 6, { cam: [-2.4, 6.6, 28], shift: [0, 0.13] }),
  k(11.4, [-1.6, 8.6, 5], [-1.9, 8.6, -20], [0, 0], 0, { cam: [-1.9, 8.6, 25] }),
  k(12.05, [-2.1, 8.6, -5], [-2.1, 8.6, -20], [0, 0.03], 0, { cam: [-2.1, 8.6, 28] }),
  k(12.9, [0.5, 8.6, -14.6], [1.35, 8.6, -20], [0, 0.14], 0, { cam: [0.8, 8.6, -11.5], shift: [0, 0.18] }),
  k(13.7, [0.9, 8.6, -15], [1.35, 8.6, -20], [0, 0.14], 0, { cam: [1, 8.6, -12], shift: [0, 0.18] }),
  // the minus is gone: back out through the debris, and watch it all go home
  k(14.3, [-1, 8.4, -3], [-1.6, 8.4, -20], [0, 0.04], 0, { cam: [-1.8, 8.5, 26] }),
  k(15.2, [2.2, 6.4, 25], [0.8, 6, 0], [0.16, 0], -3, { cam: [1, 7, 50], shift: [0, 0.13] }),
  k(16.3, [-6, 5.4, 25], [1, 6, -1], [0.16, 0], 0, { cam: [-6, 13, 48], look: [0, 3, 0], shift: [0, 0.13] }),
  k(17.3, [-4, 3.6, 21], [0.8, 3, 0], [R, 0], 0, { cam: [-5, 5, 55], look: [0.2, 3.4, 0], shift: [0, 0.14] }),
  k(18.3, [2, 5, 25.5], [3.4, 4.4, -2], [0.17, 0], 0, { cam: [2.6, 6, 56], look: [2.3, 4, -2], shift: [0, 0.14] }),
  k(19.3, [0.2, 4.2, 25.5], [3.5, 4.2, -2], [0.17, 0], 0, { cam: [2.2, 5, 56], look: [2.3, 4, -2], shift: [0, 0.14] }),
  k(20.8, [3, 4.4, 22], [3.5, 4.4, -2], [0.1, 0], 0, { cam: [2.3, 5, 48], look: [2.3, 4, -2], shift: [0, 0.1] }),
];

/** Phones see about a third of the width, so the camera steps back by `far`. */
const back = (far, up = 0.13) => (key) => ({ ...key, m: { cam: key.cam.map((v, i) => key.look[i] + (v - key.look[i]) * far), shift: [0, up], ...key.m } });

const game = [
  [0, 4, 34, 3.2],
  [-12, 8.5, 30, 2.8],
  [-5, 4.5, 30, 3],
  [-14, 3, 28, 3.4],
  [-6, 10, 31, 2.6],
  [-11, 4, 30, 3.2],
  [-7, 6.5, 29, 3],
].map(([dx, y, z, look], i) => k(YEARS[i].at, [turn.year(i) + dx, y, z], [turn.year(i), look, 0], [R, 0]));
game.push({ ...game.at(-1), at: ["all", YEARS.at(-1).at + 0.34] }); // the last year stays until it is read
game.unshift(k(CUT.game, [turn.year(0) - 12, 4, 34], [turn.year(0) - 12, 3.2, 0], [R, 0]));

const tour = [];
{
  // arrive early enough to see the first project come together
  const [[ax, ay, az], [bx, by, bz]] = [turn.eye(0, 18.8), turn.at(0)];
  tour.push(k(27.2, [ax - 6, ay, az + 3], [bx - 6, by, bz], [0.19, 0]));
}
STOPS.forEach(({ at }, i) => {
  if (i) tour.push(k(at - 0.41, turn.eye(i - 0.5, 20.5), turn.at(i - 0.5), [0.19, 0]));
  // the camera waits while a project is read
  for (const d of i < turn.last ? [-0.14, 0.25] : [-0.14, 0.1]) tour.push(k(at + d, turn.eye(i, 18.8), turn.at(i), [0.19, 0]));
});
const [tx, ty, tz] = turn.at(turn.last);
tour.push(
  k(35.35, [tx, ty + 0.5, tz + 17], [tx, ty, tz], [0.1, 0]),
  k(CUT.dive - 0.04, [tx, ty, tz + 6], [tx, ty, tz - 14], [0, 0], 0, { cam: [tx, ty, tz + 6], shift: [0, 0] }),
);
const down = (at, z, dx = 0, shift = [0.14, 0]) => k(at, [tx + dx, ty, tz + z], [tx, ty, tz + z - 20], shift, 0, { cam: [tx + dx * 0.5, ty, tz + z + 3], shift: [0, 0.1] });
const dive = [down(36.7, 0, 0, [0.05, 0]), down(37.05, -5, -1), down(37.6, -17, 1), down(38.1, -27, 1.4), down(38.65, -44, 0.5), { ...down(39.15, -56, 0, [0.16, 0]) }, down(39.65, -58, 0, [0.16, 0])];
dive.slice(-2).forEach((d) => (d.m = { cam: [tx, ty, tz - 28], look: [tx, ty, tz - 86], shift: [0, 0.13] }));

const [kx, ky, kz] = turn.keys;
const keys = [
  k(40.5, [kx - 3, ky + 13, kz + 23], [kx, ky + 1, kz], [0.17, 0]),
  k(41, [kx - 4, ky + 13, kz + 18.5], [kx - 0.2, ky, kz], [0.19, 0]),
  k(42, [kx - 1, ky + 16, kz + 14.5], [kx - 0.4, ky, kz], [0.19, 0]),
  k(43, [kx + 3, ky + 13, kz + 17], [kx - 0.6, ky, kz], [0.19, 0]),
].map(back(1.9));
const [ex, ey, ez] = turn.enter;
keys.push(k(43.8, [ex - 1.5, ey + 7, ez + 7], [ex, ey, ez], [0.05, 0]), k(44.5, [ex, ey + 1.05, ez + 0.35], [ex, ey, ez]));

const [lx, ly, lz] = turn.lens;
const lens = [
  k(CUT.lens, [lx, ly, lz + 0.72], [lx, ly, lz]),
  k(45.2, [lx, ly, lz + 1.0], [lx, ly, lz], [0, 0], 0, { cam: [lx, ly, lz + 0.8] }),
  k(45.8, [lx + 0.6, ly - 0.05, lz + 3], [lx + 0.7, ly - 0.05, lz], [0.06, 0], 0, { cam: [lx + 0.6, ly, lz + 4], shift: [0, 0.08] }),
  k(46.7, [-1, 3.6, 9.6], [0.1, 3.5, 0], [R, 0], 0, { cam: [-0.5, 3.5, 15.5], look: [-0.15, 3.5, 0], shift: [0, 0.2] }),
  k(47.6, [0.5, 3.5, 10], [0.1, 3.5, 0], [R, 0], 0, { cam: [0.2, 3.5, 16], look: [-0.15, 3.5, 0], shift: [0, 0.2] }),
  k(LENGTH - 0.5, [0, 3.4, 13], [0, 3.4, 0], [0, 0], 0, { cam: [0, 3.4, 20] }),
  k(LENGTH, [0, 3.4, 13], [0, 3.4, 0], [0, 0], 0, { cam: [0, 3.4, 20] }),
];

export const CUTS = [
  { from: 0, keys: room },
  { from: CUT.game, keys: [...game.map(back(1.9)), ...tour.slice(0, -1).map(back(2.1)), tour.at(-1), ...dive, ...keys] },
  { from: CUT.lens, keys: lens },
];
export const FAULT = { x: 0, y: 8.6, z: -20 };
