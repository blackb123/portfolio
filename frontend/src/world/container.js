import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { paint, plain, glow, PAINTS } from "./materials";
import { sideTexture } from "./lettering";

// ISO 668 dimensions, in metres
export const L20 = 6.06;
export const L40 = 12.19;
export const H = 2.59;
export const W = 2.44;

const v = new THREE.Vector3();

export function tint(geo, r, g = r, b = r) {
  const n = geo.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([r, g, b], i * 3);
  geo.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return geo;
}

export function box(w, h, d, x = 0, y = 0, z = 0, shade = 1) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return tint(g.toNonIndexed(), shade);
}

/** A box stretched between two points: beams, stays, braces. */
export function beam(a, b, t, shade = 1, t2 = t) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const g = new THREE.BoxGeometry(t, t2, A.distanceTo(B));
  const m = new THREE.Matrix4().lookAt(A, B, Math.abs(A.x - B.x) + Math.abs(A.z - B.z) < 1e-3 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0));
  m.setPosition(A.add(B).multiplyScalar(0.5));
  g.applyMatrix4(m);
  return tint(g.toNonIndexed(), shade);
}

/**
 * Trapezoidal corrugation, as rolled steel really is. Panel in the XY plane facing +z,
 * centred on x, standing on y = 0. UVs are planar, so lettering runs across the ribs.
 */
export function corrugated(w, h, { pitch = 0.28, depth = 0.036, shade = 1, u0 = 0, u1 = 1, faceted = true } = {}) {
  const n = Math.max(1, Math.round(w / pitch));
  const p = w / n;
  const profile = [];
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + i * p;
    profile.push([x, 0], [x + p * 0.3, 0], [x + p * 0.5, -depth], [x + p * 0.8, -depth]);
  }
  profile.push([w / 2, 0]);
  const pos = [];
  const nor = [];
  const uv = [];
  for (let i = 0; i < profile.length - 1; i++) {
    const [x0, z0] = profile[i];
    const [x1, z1] = profile[i + 1];
    v.set(z0 - z1, 0, x1 - x0).normalize();
    const quad = [x0, 0, z0, x1, 0, z1, x1, h, z1, x0, 0, z0, x1, h, z1, x0, h, z0];
    pos.push(...quad);
    for (let k = 0; k < 6; k++) {
      nor.push(v.x, 0, faceted ? v.z : 1);
      uv.push(lerpU(quad[k * 3] / w + 0.5, u0, u1), quad[k * 3 + 1] / h);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return tint(g, shade);
}
const lerpU = (t, a, b) => a + (b - a) * t;

const rot = (g, x, y, z) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z)));

export function frame(L) {
  const p = 0.16;
  const out = [];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      out.push(box(p, H, p, sx * (L / 2 - p / 2), H / 2, sz * (W / 2 - p / 2), 0.92));
      for (const y of [0.06, H - 0.06]) out.push(box(0.2, 0.125, 0.19, sx * (L / 2 - 0.095), y, sz * (W / 2 - 0.09), 0.42));
    }
  for (const sz of [-1, 1]) {
    out.push(box(L - 0.3, 0.16, 0.1, 0, 0.1, sz * (W / 2 - 0.055), 0.85));
    out.push(box(L - 0.3, 0.1, 0.1, 0, H - 0.07, sz * (W / 2 - 0.055), 0.95));
  }
  for (const sx of [-1, 1]) {
    out.push(box(0.1, 0.14, W - 0.3, sx * (L / 2 - 0.055), 0.1, 0, 0.85));
    out.push(box(0.1, 0.12, W - 0.3, sx * (L / 2 - 0.055), H - 0.08, 0, 0.95));
  }
  return out;
}

const side = (L, z, shade) => corrugated(L - 0.3, H - 0.26, { shade }).translate(0, 0.13, z);

export function roof(L) {
  const g = corrugated(L - 0.2, W - 0.14, { pitch: 0.42, depth: 0.02, shade: 1.02 });
  rot(g, -Math.PI / 2, 0, 0);
  return g.translate(0, H - 0.03, W / 2 - 0.07);
}

function endWall(L, sx) {
  const g = corrugated(W - 0.3, H - 0.26, { shade: 0.95 });
  rot(g, 0, (sx * Math.PI) / 2, 0);
  return g.translate(sx * (L / 2 - 0.04), 0.13, 0);
}

function doors(L) {
  const x = L / 2 - 0.05;
  const out = [];
  for (const s of [-1, 1]) {
    out.push(box(0.05, H - 0.3, W / 2 - 0.17, x, H / 2, s * (W / 4 - 0.04), 0.97));
    for (const k of [0.28, 0.72]) {
      const z = s * (W / 2 - 0.16) * k;
      out.push(box(0.045, H - 0.18, 0.045, x + 0.06, H / 2, z, 0.62));
      out.push(box(0.05, 0.05, 0.3, x + 0.085, 1.05, z + 0.08, 0.55));
    }
  }
  return out;
}

/** Sealed box for the instanced stacks, doors on +x. Flat panels: the material draws the ribs. */
export function closedGeometry(L) {
  const p = [box(L - 0.24, H - 0.22, W - 0.08, 0, H / 2, 0, 1), box(L - 0.16, 0.06, W - 0.1, 0, H - 0.05, 0, 1.02)];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) p.push(box(0.16, H - 0.24, 0.16, sx * (L / 2 - 0.08), H / 2, sz * (W / 2 - 0.08), 0.92), ...[0.06, H - 0.06].map((y) => box(0.2, 0.125, 0.19, sx * (L / 2 - 0.095), y, sz * (W / 2 - 0.09), 0.42)));
  for (const sz of [-1, 1]) p.push(box(L - 0.3, 0.16, 0.06, 0, 0.1, sz * (W / 2 - 0.03), 0.85), box(L - 0.3, 0.1, 0.06, 0, H - 0.07, sz * (W / 2 - 0.03), 0.95));
  for (const k of [-0.82, -0.32, 0.32, 0.82]) p.push(box(0.045, H - 0.2, 0.045, L / 2 - 0.06, H / 2, (k * W) / 2, 0.6));
  return mergeGeometries(p.map(strip));
}

export function strip(g) {
  for (const name of Object.keys(g.attributes)) if (!["position", "normal", "color"].includes(name)) g.deleteAttribute(name);
  return g.index ? g.toNonIndexed() : g;
}

/**
 * An open-side 20 ft box: the long +z side is four folding leaves with the project's
 * name painted across them. open(0..1) folds the name away and reveals what's inside.
 */
export class OpenContainer {
  constructor({ color, title, code, check, inside = "#e9e2d2", dark = false }) {
    this.group = new THREE.Group();
    const L = L20;
    const back = side(L, 0, 1);
    rot(back, 0, Math.PI, 0);
    back.translate(0, 0, -W / 2 + 0.04);
    const shell = mergeGeometries([...frame(L), back, roof(L), endWall(L, -1), ...doors(L)].map(strip));
    this.paint = paint({ color, vertexColors: true, side: THREE.DoubleSide });
    const body = new THREE.Mesh(shell, this.paint);
    body.castShadow = body.receiveShadow = true;

    // Lining: ply floor and painted walls, so the work inside has a clean stage
    const lining = mergeGeometries(
      [
        box(L - 0.34, H - 0.34, 0.03, 0, H / 2, -W / 2 + 0.13, 1),
        box(0.03, H - 0.34, W - 0.24, -L / 2 + 0.13, H / 2, 0, 0.93),
        box(0.03, H - 0.34, W - 0.24, L / 2 - 0.13, H / 2, 0, 0.93),
        box(L - 0.3, 0.03, W - 0.24, 0, H - 0.17, 0, 0.9),
        box(L - 0.3, 0.05, W - 0.14, 0, 0.185, 0, 0.62),
      ].map(strip),
    );
    const inner = new THREE.Mesh(lining, plain({ color: inside, vertexColors: true, roughness: 0.85 }));
    inner.receiveShadow = true;
    this.lining = inner;
    this.leafMeshes = [];

    this.lampColor = new THREE.Color("#fff0d8");
    this.lamp = new THREE.Mesh(mergeGeometries([box(L - 0.9, 0.04, 0.07, 0, H - 0.2, 0.75), box(L - 0.9, 0.04, 0.07, 0, H - 0.2, -0.35)].map(strip)), glow("#fff0d8", 2.4));

    this.stage = new THREE.Group(); // dioramas live here: floor at y = 0.21
    this.stage.position.y = 0.21;

    this.sideMap = sideTexture({ color, title, code, check });
    const leafMat = paint({ map: this.sideMap, vertexColors: true });
    const innerMat = paint({ color, vertexColors: true, side: THREE.BackSide }); // no mirrored lettering
    this.leaves = [];
    const lw = (L - 0.32) / 4;
    const mk = (i, sign) => {
      const g = corrugated(lw - 0.012, H - 0.28, { pitch: lw / 5, u0: i / 4, u1: (i + 1) / 4 });
      g.translate((sign * lw) / 2, 0, 0);
      const m = new THREE.Mesh(g, leafMat);
      m.castShadow = true;
      m.add(new THREE.Mesh(g, innerMat));
      this.leafMeshes.push(m);
      return m;
    };
    // pair: outer leaf hinges on the post, inner leaf hinges on the outer one
    for (const s of [-1, 1]) {
      const outer = new THREE.Group();
      outer.position.set((s * (L - 0.32)) / 2, 0.14, W / 2 - 0.03);
      const inner2 = new THREE.Group();
      inner2.position.x = -s * lw;
      outer.add(mk(s < 0 ? 0 : 3, -s), inner2);
      inner2.add(mk(s < 0 ? 1 : 2, -s));
      this.leaves.push({ s, outer, inner: inner2 });
      this.group.add(outer);
    }
    this.group.add(body, inner, this.lamp, this.stage);
    this.dark = dark;
    this.amount = -1;
    this.open(0);
  }

  open(t) {
    if (Math.abs(t - this.amount) < 1e-4) return;
    this.amount = t;
    for (const { s, outer, inner } of this.leaves) {
      outer.rotation.y = s * t * Math.PI * 0.62;
      inner.rotation.y = -s * t * Math.PI * 0.94;
    }
    this.lamp.material.color.copy(this.lampColor).multiplyScalar(0.3 + 2.2 * t);
    const on = t > 0.01;
    this.stage.visible = this.lining.visible = this.lamp.visible = on;
    for (const m of this.leafMeshes) {
      m.children[0].visible = on;
      m.castShadow = on;
    }
  }
}

/** A sealed box with its name on the side, for the index of smaller projects. */
export function namedContainer({ color, title, code, check }) {
  const g = new THREE.Group();
  const L = L20;
  const shell = strip(mergeGeometries([...frame(L), roof(L), endWall(L, -1), ...doors(L)].map(strip)));
  const body = new THREE.Mesh(shell, paint({ color, vertexColors: true }));
  const map = sideTexture({ color, title, code, check });
  const face = new THREE.Mesh(corrugated(L - 0.3, H - 0.26).translate(0, 0.13, W / 2 - 0.04), paint({ map, vertexColors: true }));
  const rear = new THREE.Mesh(rot(corrugated(L - 0.3, H - 0.26), 0, Math.PI, 0).translate(0, 0.13, -W / 2 + 0.04), face.material);
  body.castShadow = face.castShadow = true;
  body.receiveShadow = face.receiveShadow = true;
  g.add(body, face, rear);
  return g;
}

export const paintOf = (name) => PAINTS[name] ?? name;
