// Where each world stands. Shared by the camera script and by the scenes themselves.
export const FACE = { y: 3.1, h: 6.4, aspect: 1.42857, mid: 0.468 };

/** Portrait coordinates (in portrait heights, y down) to the world. */
export const onFace = (x, y) => [x * FACE.h - FACE.mid * FACE.h * FACE.aspect, FACE.y + (0.5 - y) * FACE.h];

export const GAME = { x: 200, step: 34 };
export const TOUR = {
  slugs: ["essen-ciels", "mangwa-service", "logis-dherguine", "nems-service", "delivery-platform", "neanx", "byn-delivery", "eluvin", "vendeo"],
  shots: ["essen-ciels", "mangwa-1", "logis-1", "nems-2", "delivery-1", "neanx-1", "byn-1", "eluvin-1", "vendeo-1"],
  x: 462,
  r: 13,
  w: 10,
  h: 6.25,
};
const LAST = TOUR.slugs.length - 1;
const angle = (i) => ((i - LAST) * (350 / LAST) * Math.PI) / 180;
const KEY = 1.25;
const top = 5 + LAST * 3;
const keys = [TOUR.x, top - 9, -66];
export const PAD = { cols: 28, rows: 15, pitch: 1.2, z: -78, key: KEY, across: 14, deep: 5, enter: [13, 2] };

export const turn = {
  last: LAST,
  year: (i) => GAME.x + i * GAME.step,
  angle,
  at: (i) => [TOUR.x + Math.sin(angle(i)) * TOUR.r, 5 + i * 3, Math.cos(angle(i)) * TOUR.r],
  eye: (i, far) => [TOUR.x + Math.sin(angle(i)) * (TOUR.r + far), 5 + i * 3 + 1, Math.cos(angle(i)) * (TOUR.r + far)],
  keys,
  key: (c, r) => [keys[0] + (c - (PAD.across - 1) / 2) * KEY, keys[1], keys[2] + (r - (PAD.deep - 1) / 2) * KEY],
  lens: [...onFace(0.53912, 0.39558), 0.36],
};
turn.enter = turn.key(...PAD.enter);
turn.enter[1] += 0.3;
