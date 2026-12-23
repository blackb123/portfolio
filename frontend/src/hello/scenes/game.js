// year = 2020 … 2026. One level, played by the scroll. Each year the graphics get better:
// flat and three greys at first, then depth, then colour, then light.
import * as THREE from "three";
import { clamp, lerp, ramp, smooth } from "../conductor";
import { YEARS } from "../script";
import { GAME, turn } from "../places";

const FONT = {
  0: ["111", "101", "101", "101", "111"],
  1: ["110", "010", "010", "010", "111"],
  2: ["111", "001", "111", "100", "111"],
  3: ["111", "001", "111", "001", "111"],
  4: ["101", "101", "111", "001", "001"],
  5: ["111", "100", "111", "001", "111"],
  6: ["111", "100", "111", "101", "111"],
};
const BUG = ["00100100", "00011000", "00111100", "01011010", "11111111", "10111101", "10100101", "00100100"];
const HALF = 7.5;
const LAST = YEARS.length - 1;
const M = new THREE.Matrix4();
const V = new THREE.Vector3();
const S = new THREE.Vector3();
const Q0 = new THREE.Quaternion();
const C = new THREE.Color();

/** The path of the player: a list of places to stand, and the height of the jump between them. */
const path = [];
YEARS.forEach((_, i) => {
  const x = i * GAME.step;
  path.push([x - 12.5, 0, 0], [x - HALF + 1, 5, 2.4]);
  for (const c of [-0.5, 0.5, 1.5]) path.push([x + c * 4 - 0.9, 5, 0], [x + c * 4 + 0.9 > x + HALF ? x + HALF - 1 : x + c * 4 + 0.9, 5, 1.1]);
  path.push([x + HALF - 0.6, 5, 0], [x + 12, 0, 1.2], [x + 14, 0, 0], [x + 20, 0, 3.4]);
});
function player(x) {
  let i = path.findIndex((p) => p[0] > x);
  if (i < 0) return [5, 0];
  if (i === 0) return [0, 0];
  const [a, b] = [path[i - 1], path[i]];
  const t = clamp((x - a[0]) / (b[0] - a[0] || 1));
  return [lerp(a[1], b[1], t) + 4 * b[2] * t * (1 - t), b[2] ? t : 0];
}

export function makeGame({ red }) {
  const group = new THREE.Group();
  group.position.x = GAME.x;
  const world = new THREE.Group(); // everything that starts flat
  group.add(world);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const mat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  const ink = mat("#ffffff");
  const ground = mat("#777777");
  const block = mat("#333333");
  const fill = (geo, m, list) => {
    const mesh = new THREE.InstancedMesh(geo, m, list.length);
    list.forEach(([x, y, z, w = 1, h = 1, d = 1], i) => mesh.setMatrixAt(i, M.compose(V.set(x, y, z), Q0, S.set(w, h, d))));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    world.add(mesh);
    return mesh;
  };
  const digits = [];
  YEARS.forEach(({ year }, i) =>
    [...String(year)].forEach((ch, c) =>
      FONT[ch].forEach((row, y) => [...row].forEach((on, x) => on === "1" && digits.push([i * GAME.step + c * 4 - 7 + x, 4.5 - y, 0, ...Array(3).fill(i > 1 ? 0.95 : 1)]))),
    ),
  );
  fill(cube, ink, digits);

  const soil = [];
  for (let x = -34; x < LAST * GAME.step + 40; x++) for (const y of [0, 1]) if (y === 0 || (x * 7 + 3) % 5 < 3) soil.push([x, -0.5 - y, 0, x > GAME.step ? 0.95 : 1, x > GAME.step ? 0.95 : 1, y ? 3 : 5]);
  fill(cube, ground, soil);

  // the bugs between the years, and the player's jump over each of them
  const bugs = YEARS.slice(0, -1).map((_, i) => {
    const list = [];
    BUG.forEach((row, y) => [...row].forEach((on, x) => on === "1" && list.push([(x - 3.5) * 0.28, (7.5 - y) * 0.28, 0, 0.29, 0.29, 0.6])));
    const b = fill(cube, ink, list);
    b.position.x = i * GAME.step + 17;
    return b;
  });

  // what grows behind once there is data to show
  const rnd = (n) => (Math.abs(Math.sin(n * 127.1) * 43758.5) % 1);
  const towers = [];
  // they stand behind the numbers and leave the side with the text open
  for (let i = 2, n = 0; i <= LAST; i++) for (let x = i * GAME.step - 5; x < i * GAME.step + 17; x += 0.85, n++) {
    const row = n % 4;
    towers.push({ x: x + rnd(n), z: -7 - row * 4.5, h: 1 + Math.pow(rnd(n + 9), 2) * (6 + row * 3), w: 1.7 + rnd(n + 5) * 1.6 });
  }
  const city = fill(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), block, towers.map((t) => [t.x, 0, t.z]));
  city.castShadow = false;

  const hero = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.7, 0.95).translate(0, 0.85, 0), red);
  hero.castShadow = true;
  world.add(hero);

  let last = null;
  return {
    group,
    /** Returns how the picture should look: level (0 is 2020), light, and where the player is. */
    update(s) {
      const level = (s - YEARS[0].at) / (YEARS[1].at - YEARS[0].at);
      const x = Math.min(level * GAME.step, LAST * GAME.step + 6.8);
      world.scale.z = lerp(0.03, 1, smooth(ramp(level, 0.4, 0.85)));
      const [y, air] = player(x);
      const stretch = 1 + Math.sin(air * Math.PI) * 0.16;
      hero.position.set(x, y, 0);
      hero.scale.set(1 / stretch, stretch, 1);
      hero.rotation.z = air ? -0.22 * Math.sin(air * Math.PI * 2) : 0;
      bugs.forEach((b) => {
        const d = x - b.position.x;
        b.scale.y = lerp(1, 0.16, smooth(ramp(d, 0.4, 1.6)));
        b.position.y = d < 0 && d > -20 ? Math.abs(Math.sin(d * 0.7)) * 0.35 : 0;
        b.visible = d < 9;
      });
      const light = smooth(ramp(level, 3.35, 3.8));
      const colour = ramp(level, 1.6, 2);
      ink.color.set("#ffffff").lerp(C.set("#141516"), light);
      ink.roughness = lerp(0.8, 0.28, ramp(level, 4.4, 4.9));
      ground.color.set("#a9a9a9").lerp(C.set("#e6e5e1"), light);
      block.color.set("#3a3a3a").lerp(C.set("#dcdbd6"), light);
      if (last !== s) {
        last = s;
        towers.forEach((t, i) => {
          const g = smooth(ramp(x, t.x - 24, t.x - 8)) * (1 - smooth(ramp(x, t.x + 7, t.x + 14)));
          city.setMatrixAt(i, M.compose(V.set(t.x, 0, t.z), Q0, S.set(t.w, Math.max(0.001, g * t.h), t.w)));
        });
        city.instanceMatrix.needsUpdate = true;
      }
      return { level, light, colour, x: turn.year(0) + x };
    },
  };
}
