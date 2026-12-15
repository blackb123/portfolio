import * as THREE from "three";
import { glow, paint, PAINTS } from "./materials";
import { box, corrugated, frame, H, L20, roof, strip, W } from "./container";
import { merge, mesh } from "./port";
import { checkDigit, sideTexture } from "./lettering";
import { clamp, easeInOut, easeOut, lerp, ramp, smooth } from "./conductor";

const L = L20;
const CODE = "BRDU 000 001";

/**
 * The visitor's container, built in five steps as they scroll:
 * 0-1 chalk outline · 1-2 frame · 2-3 panels and paint · 3-4 inspection · 4-5 crane.
 */
export function makeAssembly() {
  const root = new THREE.Group(); // stays on the pad: chalk and test rig
  const cargo = new THREE.Group(); // the box itself: the crane takes it away
  root.add(cargo);

  // chalk: outline, centre lines and corner marks on the concrete
  const chalk = glow("#fffaf0", 0.95);
  const strokes = [];
  const stroke = (x0, z0, x1, z1, t0, t1, w = 0.1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, w).rotateX(-Math.PI / 2).translate(0.5, 0, 0), chalk);
    m.position.set(x0, 0.025, z0);
    m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    m.receiveShadow = true;
    strokes.push({ m, len, t0, t1 });
    root.add(m);
  };
  const [X, Z] = [L / 2, W / 2];
  stroke(-X, -Z, X, -Z, 0.05, 0.3);
  stroke(X, -Z, X, Z, 0.28, 0.42);
  stroke(X, Z, -X, Z, 0.4, 0.65);
  stroke(-X, Z, -X, -Z, 0.63, 0.75);
  stroke(-X - 0.9, 0, X + 0.9, 0, 0.5, 0.85, 0.03);
  stroke(0, -Z - 0.9, 0, Z + 0.9, 0.6, 0.9, 0.03);
  // dimension line along the front
  stroke(-X, Z + 0.75, X, Z + 0.75, 0.7, 0.95, 0.03);
  stroke(-X, Z + 0.5, -X, Z + 1, 0.7, 0.75, 0.03);
  stroke(X, Z + 0.5, X, Z + 1, 0.9, 0.95, 0.03);

  const primer = new THREE.Color("#9a9b96");
  const signal = new THREE.Color(PAINTS.signal);
  const mat = paint({ color: "#ffffff", vertexColors: true, side: THREE.DoubleSide });
  mat.color.copy(primer);

  // parts with their own arrival window and flight path
  const parts = [];
  const part = (geo, t0, t1, from, spin = [0, 0, 0], m = mat) => {
    const o = mesh(geo, m);
    const g = new THREE.Group();
    g.add(o);
    cargo.add(g);
    parts.push({ g, t0, t1, from, spin });
    return g;
  };
  // frame(L) lists 4 posts with 2 castings each, then rails
  const f = frame(L).map(strip);
  for (let i = 0; i < 4; i++) part(merge(f.slice(i * 3, i * 3 + 3)), 1.04 + i * 0.1, 1.4 + i * 0.1, [0, 9 + i, 0], [0, 0.8, 0]);
  f.slice(12).forEach((g, i) => part(g, 1.42 + i * 0.05, 1.68 + i * 0.05, [i % 2 ? 7 : -7, 1.5, 0]));

  part(merge([box(L - 0.3, 0.06, W - 0.14, 0, 0.18, 0, 0.6)]), 2.02, 2.28, [0, 0, 7]);
  const wall = corrugated(L - 0.3, H - 0.26).rotateY(Math.PI).translate(0, 0.13, -W / 2 + 0.04);
  part(wall, 2.14, 2.46, [0, 1, -9], [0.5, 0, 0]);
  const end = (sx) => corrugated(W - 0.3, H - 0.26, { shade: 0.95 }).rotateY((sx * Math.PI) / 2).translate(sx * (L / 2 - 0.04), 0.13, 0);
  part(end(-1), 2.24, 2.54, [-9, 1, 0], [0, 0, 0.4]);
  part(roof(L), 2.5, 2.8, [0, 8, 0], [0, 0.5, 0]);

  // the lettered side; its texture carries the visitor's label
  const sideMat = paint({ map: sideTexture({ color: "#ffffff", title: " ", code: CODE, check: checkDigit("BRDU000001") }), vertexColors: true, side: THREE.DoubleSide });
  part(corrugated(L - 0.3, H - 0.26).translate(0, 0.13, W / 2 - 0.04), 2.36, 2.7, [0, 1, 9], [-0.5, 0, 0], sideMat);

  // real hinged doors on +x
  const doors = [-1, 1].map((s) => {
    const hinge = new THREE.Group();
    hinge.position.set(L / 2 - 0.05, 0, s * (W / 2 - 0.13));
    const w = W / 2 - 0.14;
    const g = [box(0.05, H - 0.3, w, 0, H / 2, (-s * w) / 2, 0.97)];
    for (const k of [0.3, 0.72]) g.push(box(0.045, H - 0.18, 0.045, 0.06, H / 2, -s * w * k, 0.62), box(0.05, 0.05, 0.28, 0.085, 1.05, -s * w * k, 0.5));
    hinge.add(mesh(merge(g), mat));
    const holder = part(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([], 3)), 2.62, 2.92, [8, 1, 0]);
    holder.clear();
    holder.add(hinge);
    return { hinge, s };
  });

  // inspection: a light frame travels the length of the box
  const ring = new THREE.Group();
  const ringMat = glow("#aef3e2", 3);
  const [rw, rh, rt] = [W + 0.7, H + 0.6, 0.05];
  ring.add(new THREE.Mesh(merge([box(rt, rt, rw, 0, rh, 0), box(rt, rh, rt, 0, rh / 2, rw / 2), box(rt, rh, rt, 0, rh / 2, -rw / 2), box(rt, rt, rw, 0, 0.04, 0)]), ringMat));
  root.add(ring);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(L - 1, 0.05, 0.1).translate(0, H - 0.24, 0), glow("#fff0d8", 1));
  cargo.add(lamp);

  const api = {
    root,
    cargo,
    setLabel(text) {
      const draw = sideTexture({ color: "#ffffff", title: text, code: CODE, check: checkDigit("BRDU000001") });
      sideMat.map.dispose();
      sideMat.map = draw;
      sideMat.needsUpdate = true;
      api.tintSide();
    },
    tintSide() {
      sideMat.color.copy(mat.color);
    },
    /** at dusk the visitor's box keeps its own light, so the eye can follow it out */
    ember(k) {
      for (const m of [mat, sideMat]) {
        m.emissive.copy(signal);
        m.emissiveIntensity = k;
      }
    },
    /** s: 0..5 */
    update(s, time) {
      for (const k of strokes) {
        const u = easeOut(ramp(s, k.t0, k.t1));
        k.m.visible = u > 0.001;
        k.m.scale.x = Math.max(0.001, u * k.len);
      }
      for (const p of parts) {
        const raw = ramp(s, p.t0, p.t1);
        const u = easeOut(raw);
        p.g.visible = raw > 0.001;
        p.g.position.set(p.from[0] * (1 - u), p.from[1] * (1 - u), p.from[2] * (1 - u));
        p.g.rotation.set(p.spin[0] * (1 - u), p.spin[1] * (1 - u), p.spin[2] * (1 - u));
      }
      mat.color.lerpColors(primer, signal, smooth(ramp(s, 2.72, 3.02)));
      api.tintSide();
      // doors swing open, the box is checked, doors close
      const open = easeInOut(ramp(s, 3.02, 3.3)) * (1 - easeInOut(ramp(s, 3.68, 3.95)));
      for (const d of doors) d.hinge.rotation.y = d.s * open * -1.9;
      const test = ramp(s, 3.1, 3.85);
      ring.visible = test > 0 && test < 1;
      ring.position.x = lerp(-L / 2 - 0.6, L / 2 + 0.6, smooth(test));
      const on = open * (Math.sin(time * 23) > -0.3 || open > 0.8 ? 1 : 0.3);
      lamp.visible = s > 2.5;
      lamp.material.color.set("#fff0d8").multiplyScalar(clamp(on) * 3);
    },
  };
  return api;
}
