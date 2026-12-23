// Bakes the two physics events of /hello (the drop and the crash) with Rapier, so the page
// itself ships no physics engine and the reader can scroll time backwards.
// Run from frontend/: node tools/hello-physics.mjs <folder that has @dimforge/rapier3d-compat>
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
const req = createRequire(path.resolve(process.argv[2], "x.js"));
const m = await import(pathToFileURL(req.resolve("@dimforge/rapier3d-compat")).href);
const R = m.default?.init ? m.default : m;
await R.init();
const { layout, SCREENS, TILES, CURSOR } = await import(pathToFileURL(path.resolve("src/hello/layout.js")).href);
const glyphs = JSON.parse(fs.readFileSync("src/hello/glyphs.json"));
const letters = layout(glyphs.display);

let seed = 7;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const spread = (k) => (rnd() - 0.5) * 2 * k;
const euler = (x, y, z) => { // small angles, XYZ
  const [a, b, c] = [x / 2, y / 2, z / 2], s = Math.sin, k = Math.cos;
  return { x: s(a) * k(b) * k(c) + k(a) * s(b) * s(c), y: k(a) * s(b) * k(c) - s(a) * k(b) * s(c), z: k(a) * k(b) * s(c) + s(a) * s(b) * k(c), w: k(a) * k(b) * k(c) - s(a) * s(b) * s(c) };
};
const hull = (l) => {
  const pts = [];
  for (const c of l.d) for (let i = c.length - 2; i > 0; i -= 2) for (const z of [-l.depth / 2, l.depth / 2]) pts.push(c[i] * l.size - l.cx, c[i + 1] * l.size - l.cy, z);
  return R.ColliderDesc.convexHull(new Float32Array(pts));
};
const FPS = 24;
const record = (bodies) => bodies.map((b) => { const p = b.translation(), q = b.rotation(); return [p.x, p.y, p.z, q.x, q.y, q.z, q.w]; });

/* ---- the drop: EMERY lands first, BRAD lands on top of it, then the red block.
   Same world, many seeds: keep the first one where the name is still readable at the end. */
const tiltOf = (r) => (2 * Math.acos(Math.min(1, Math.hypot(r[6], r[4]))) * 180) / Math.PI; // turning on the spot is fine
function simulate(n) {
  seed = n * 7919 + 7;
  const world = new R.World({ x: 0, y: -9.8, z: 0 });
  world.timestep = 1 / (FPS * 5);
  const ground = world.createCollider(R.ColliderDesc.cuboid(60, 1, 60).setTranslation(0, -1, 0).setFriction(1).setRestitution(0.06));
  const things = letters.map((l) => {
    const up = l.row ? 4.4 : 2.3;
    const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(l.x, l.y + up + spread(0.35), spread(0.05)).setRotation(euler(spread(0.012), spread(0.05), spread(0.075))).setCcdEnabled(true).setAngularDamping(1.6));
    world.createCollider(hull(l).setDensity(l.row ? 0.45 : 1).setFriction(1).setRestitution(0.05), b);
    return b;
  });
  const cur = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(CURSOR.x + 0.9, 8.6, 0.2).setRotation(euler(0.01, 0.2, 0.03)).setCcdEnabled(true).setAngularDamping(1.2));
  world.createCollider(R.ColliderDesc.cuboid(CURSOR.w / 2, CURSOR.h / 2, CURSOR.d / 2).setFriction(1).setRestitution(0.08), cur);
  things.push(cur);
  const drop = [record(things)];
  const hits = [];
  let was = things.map(() => 0);
  for (let f = 1; f <= FPS * 3; f++) {
    for (let i = 0; i < 5; i++) world.step();
    drop.push(record(things));
    things.forEach((b, i) => { const v = b.linvel().y; if (was[i] < -3 && v - was[i] > 2.5) hits.push([+(f / FPS).toFixed(2), +Math.min(1, -was[i] / 11).toFixed(2)]); was[i] = v; });
  }
  return { world, ground, things, drop, hits, tilt: drop.at(-1).map(tiltOf) };
}
let pick = null;
for (let n = 0; n < 400 && !pick; n++) {
  const s = simulate(n);
  if (Math.max(...s.tilt) < 7 && Math.max(...s.drop.at(-1).slice(0, 9).map((r, i) => Math.abs(r[0] - letters[i].x))) < 0.35) pick = s;
  else s.world.free();
  if (pick) console.log("seed", n);
}
if (!pick) throw new Error("no drop left the name standing");
const { world, ground, things, drop, hits } = pick;
console.log("tilt at rest", pick.tilt.map((v) => v.toFixed(1)).join(" "), "hits", JSON.stringify(hits));

/* ---- the crash: someone typed a minus sign, and gravity points up */
world.removeCollider(ground, false);
const screens = SCREENS.map((s) => {
  const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(s.x, s.y, s.z).setGravityScale(0.55));
  world.createCollider(R.ColliderDesc.cuboid(s.w / 2, s.h / 2, s.d / 2).setDensity(0.6).setRestitution(0.2), b);
  return b;
});
const tiles = [];
for (let i = 0; i < TILES.nx; i++) for (let j = 0; j < TILES.nz; j++) {
  const x = (i - (TILES.nx - 1) / 2) * TILES.size, z = (j - (TILES.nz - 1) / 2) * TILES.size + TILES.z;
  const b = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, -TILES.h / 2, z).setGravityScale(0.3));
  world.createCollider(R.ColliderDesc.cuboid(TILES.size / 2 - 0.01, TILES.h / 2, TILES.size / 2 - 0.01).setDensity(0.7).setRestitution(0.25).setFriction(0.3), b);
  b.wait = Math.hypot(x, z) * 0.06 + rnd() * 0.12;
  tiles.push(b);
}
const all = [...things, ...screens, ...tiles];
const crash = [record(all)];
world.gravity = { x: 0, y: 4.5, z: 0 };
const kick = (b, k, up = 1) => {
  const p = b.translation(), r = Math.hypot(p.x, p.z) + 0.6;
  b.setLinvel({ x: (p.x / r) * k + spread(0.8), y: (0.5 + rnd() * 1.9) * up, z: (p.z / r) * k + spread(1.1) }, true);
  b.setAngvel({ x: spread(1.5), y: spread(1.5), z: spread(1.5) }, true);
};
things.forEach((b) => (b.setLinearDamping(0.5), b.setAngularDamping(0.25), b.setGravityScale(0.6, true), kick(b, 1.5)));
screens.forEach((b) => (b.setLinearDamping(0.5), b.setAngularDamping(0.3), kick(b, 1.6)));
const T = 5;
for (let f = 1; f <= FPS * T; f++) {
  const t = f / FPS;
  if (t > 0.9) { // then everything hangs in the air
    world.gravity = { x: 0, y: Math.max(0.05, 4.5 - (t - 0.9) * 6), z: 0 };
    all.forEach((b) => b.setLinearDamping(Math.min(1.9, 0.5 + (t - 0.9) * 1.6)));
  }
  for (const b of tiles) if (b.wait !== null && t > b.wait) { b.setBodyType(R.RigidBodyType.Dynamic, true); b.setAngularDamping(0.35); kick(b, 1.8, 0.75); b.wait = null; }
  for (let i = 0; i < 5; i++) world.step();
  crash.push(record(all));
}
const ys = crash.at(-1).map((r) => r[1]);
console.log("bodies", all.length, "y range at the end", Math.min(...ys).toFixed(1), Math.max(...ys).toFixed(1));

/* ---- int16: positions / 1000, quaternions / 32000 with a continuous sign */
const pack = (list) => {
  const n = list[0].length, a = new Int16Array(list.length * n * 7);
  list.forEach((fr, f) => fr.forEach((r, i) => {
    if (f) { const p = list[f - 1][i]; if (r[3] * p[3] + r[4] * p[4] + r[5] * p[5] + r[6] * p[6] < 0) for (let k = 3; k < 7; k++) r[k] *= -1; }
    r.forEach((v, k) => (a[(f * n + i) * 7 + k] = Math.round(Math.max(-32767, Math.min(32767, v * (k < 3 ? 1000 : 32000))))));
  }));
  return Buffer.from(a.buffer);
};
const A = pack(drop), B = pack(crash);
fs.writeFileSync("public/hello/physics.bin", Buffer.concat([A, B]));
fs.writeFileSync("src/hello/physics.json", JSON.stringify({ fps: FPS, drop: { frames: drop.length, bodies: things.length }, crash: { frames: crash.length, bodies: all.length }, hits }));
console.log("bytes", A.length + B.length);
