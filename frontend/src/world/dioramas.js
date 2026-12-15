import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { glow, plain, steel } from "./materials";
import { beam, box, H, strip, tint } from "./container";
import { canvasTexture, setFont } from "./lettering";
import { merge, mesh, rng } from "./port";
import { clamp, easeInOut, easeOut, lerp, ramp, smooth } from "./conductor";

// Each container holds a working miniature of what the project does.
// Stage: x -2.75..2.75, y 0..2.15, z -1..1.1, open towards +z.
// build(stage, box) returns update(time, dt).

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const P = new THREE.Vector3();
const S = new THREE.Vector3();
const E = new THREE.Euler();
const put = (im, i, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
  im.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)));
};
const instanced = (geo, mat, n, cast = true) => {
  const im = new THREE.InstancedMesh(geo, mat, n);
  im.castShadow = cast;
  im.receiveShadow = true;
  im.frustumCulled = false;
  return im;
};

const pawnGeo = () =>
  merge([
    tint(new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.135, 0.03], [0.075, 0.16], [0.06, 0.34], [0.085, 0.37], [0, 0.39]].map(([x, y]) => new THREE.Vector2(x, y)), 14), 1),
    tint(new THREE.SphereGeometry(0.088, 14, 10).translate(0, 0.46, 0), 1),
  ]);

/* TicketFlow: a queue that moves, a ticket that prints, a board that calls */
function queue(stage) {
  const board = canvasTexture(640, 200, () => {}, { mip: false });
  const draw = (n, flash) =>
    board.userData.redraw((c, w, h) => {
      c.fillStyle = "#15130f";
      c.fillRect(0, 0, w, h);
      c.fillStyle = flash ? "#fff1c9" : "#ffb02e";
      c.textBaseline = "middle";
      setFont(c, 150, { weight: 700, stretch: "condensed" });
      c.textAlign = "left";
      c.fillText(`A${String(n).padStart(3, "0")}`, 34, h / 2 + 8);
      c.textAlign = "right";
      c.fillText(String((n % 3) + 1), w - 40, h / 2 + 8);
      c.beginPath(); // arrow to the counter
      c.moveTo(392, h / 2 - 34);
      c.lineTo(440, h / 2);
      c.lineTo(392, h / 2 + 34);
      c.fill();
    });
  let n = 46;
  draw(n, false);
  const housing = mesh(strip(box(2.7, 0.92, 0.14, 0.2, 1.62, -0.92)), plain({ color: "#22211e" }));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2.52, 0.79), glow("#ffffff", 1.9, { map: board }));
  face.position.set(0.2, 1.62, -0.84);

  const counter = mesh(merge([box(0.55, 0.62, 1.5, -2.3, 0.31, -0.15, 1), box(0.7, 0.05, 1.62, -2.27, 0.64, -0.15, 0.55), ...[-0.65, -0.15, 0.35].map((z) => box(0.04, 0.34, 0.4, -2.36, 0.85, z, 0.22))]), plain({ color: "#e8ddc6", vertexColors: true }));
  const kiosk = mesh(merge([box(0.42, 1.05, 0.36, 2.35, 0.52, 0.2, 1), box(0.34, 0.3, 0.05, 2.35, 0.82, 0.39, 0.2), box(0.3, 0.03, 0.1, 2.35, 0.56, 0.4, 0.15)]), plain({ color: "#cf9330", vertexColors: true }));
  const ticket = mesh(strip(box(0.2, 0.34, 0.008, 0, -0.17, 0)), plain({ color: "#fffdf6" }), false);
  ticket.position.set(2.35, 0.55, 0.46);

  // switchback barriers
  const posts = [];
  const belts = [];
  for (const [a, b, z] of [[-1.5, 1.25, 0.1], [-0.95, 1.8, 0.62]]) {
    for (let x = a; x <= b + 0.01; x += (b - a) / 3) posts.push(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 8).translate(x, 0.22, z), new THREE.CylinderGeometry(0.08, 0.09, 0.02, 14).translate(x, 0.01, z));
    belts.push(box(b - a, 0.05, 0.008, (a + b) / 2, 0.38, z));
  }
  stage.add(housing, face, counter, kiosk, ticket);
  stage.add(mesh(merge(posts.map((g) => tint(g, 1))), steel({ color: "#3c3d3c" })), mesh(merge(belts), plain({ color: "#a52f1b" })));

  const path = new THREE.CatmullRomCurve3([[2.3, 0.9], [1.6, 0.88], [-1.2, 0.86], [-1.32, 0.62], [-1.2, 0.36], [1.5, 0.36], [1.62, 0.1], [1.5, -0.16], [-1.2, -0.16], [-1.85, -0.16]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "catmullrom", 0.2);
  const N = 15;
  const pawns = instanced(pawnGeo(), plain({ vertexColors: true, roughness: 0.42 }), N);
  const pal = ["#24405f", "#1f6f73", "#6e2a22", "#cf9330", "#7d9273", "#3a3f42", "#6fa0b5"];
  for (let i = 0; i < N; i++) pawns.setColorAt(i, new THREE.Color(pal[i % pal.length]));
  stage.add(pawns);
  let last = -1;
  return (t) => {
    const beat = t / 2.1;
    const k = Math.floor(beat);
    const f = beat - k;
    if (k !== last) {
      last = k;
      n = 46 + (((k % 900) + 900) % 900);
      draw(n, true);
    } else if (f > 0.22 && f < 0.3) draw(n, false);
    const step = easeInOut(clamp(f / 0.55));
    ticket.scale.y = 0.15 + 0.85 * easeOut(ramp(f, 0.1, 0.6));
    for (let i = 0; i < N; i++) {
      // each person keeps their colour as the line advances
      const slot = (((i + k) % N) + N) % N;
      const u = (slot + step) / N;
      path.getPointAt(Math.min(1, u), P);
      const hop = Math.sin(step * Math.PI) * 0.035;
      const s = Math.min(1, u * 14, (1 - u) * 14);
      put(pawns, i, P.x, hop, P.z, s, s, s);
    }
    pawns.instanceMatrix.needsUpdate = true;
  };
}

/* Web Radio: a live studio inside, a mast on the roof */
function radio(stage, box3) {
  const speaker = (x) => {
    const g = new THREE.Group();
    g.position.set(x, 0, -0.45);
    g.add(mesh(new RoundedBoxGeometry(0.98, 1.72, 0.66, 3, 0.04).translate(0, 0.88, 0), plain({ color: "#2a2723" })));
    const cones = [[0.34, 0.52], [0.34, 1.14]].map(([r, y]) => {
      const c = new THREE.Group();
      c.position.set(0, y, 0.335);
      const ring = mesh(new THREE.TorusGeometry(r, 0.035, 10, 36), steel({ color: "#8d8a82" }), false);
      const cone = mesh(new THREE.ConeGeometry(r * 0.95, 0.16, 36, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.05), plain({ color: "#d9a022", side: THREE.DoubleSide, roughness: 0.55 }), false);
      const cap = mesh(new THREE.SphereGeometry(r * 0.32, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0, 0, -0.07), plain({ color: "#1b1a18", roughness: 0.4 }), false);
      c.add(ring, cone, cap);
      g.add(c);
      return c;
    });
    const tw = mesh(new THREE.SphereGeometry(0.1, 16, 10).translate(0, 1.6, 0.31), steel({ color: "#c9c4b6" }), false);
    g.add(tw);
    stage.add(g);
    return cones;
  };
  const cones = [...speaker(-2.1), ...speaker(2.1)];

  const sign = canvasTexture(512, 160, (c, w, h) => {
    c.fillStyle = "#7a1208";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#fff2e0";
    c.textAlign = "center";
    c.textBaseline = "middle";
    setFont(c, 104, { weight: 800 });
    c.fillText("ON AIR", w / 2, h / 2 + 6);
  });
  const signMat = glow("#ffffff", 1.6, { map: sign });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.47), signMat);
  s.position.set(0, 1.72, -0.86);
  stage.add(mesh(strip(box(1.6, 0.56, 0.1, 0, 1.72, -0.92)), plain({ color: "#1d1b19" })), s);

  // desk, faders, level meters
  stage.add(mesh(merge([box(2.5, 0.07, 0.86, 0, 0.72, 0.15, 1), box(0.07, 0.72, 0.8, -1.18, 0.36, 0.15, 0.7), box(0.07, 0.72, 0.8, 1.18, 0.36, 0.15, 0.7)]), plain({ color: "#b88a52", vertexColors: true })));
  const deskTop = mesh(new THREE.BoxGeometry(1.9, 0.1, 0.56).rotateX(0.2).translate(0, 0.83, 0.2), plain({ color: "#2b2c2d" }));
  stage.add(deskTop);
  const F = 14;
  const faders = instanced(new THREE.BoxGeometry(0.06, 0.05, 0.05), plain({ color: "#f1e8d4" }), F, false);
  const meters = instanced(new THREE.BoxGeometry(0.07, 1, 0.04).translate(0, 0.5, 0), glow("#ffffff", 1.3), F, false);
  for (let i = 0; i < F; i++) meters.setColorAt(i, new THREE.Color(i % 5 === 4 ? "#ff8a3c" : "#7fe0a5"));
  stage.add(faders, meters);

  // microphone on a boom arm
  const mic = new THREE.Group();
  mic.add(mesh(merge([beam([0.95, 0.75, 0.0], [0.6, 1.36, 0.2], 0.03), beam([0.6, 1.36, 0.2], [0.14, 1.2, 0.42], 0.03)]), steel({ color: "#222" })));
  mic.add(mesh(new THREE.CapsuleGeometry(0.075, 0.16, 6, 18).rotateZ(0.35).translate(0.08, 1.14, 0.44), steel({ color: "#c9c4b8", metalness: 0.7, roughness: 0.35 })));
  stage.add(mic);

  // the mast, standing on the roof outside
  const mast = new THREE.Group();
  mast.position.set(-1.6, H, -0.4);
  const bits = [];
  const h = 4.3;
  const w = (y) => 0.34 * (1 - y / (h * 1.15));
  const corner = (k, y) => [Math.cos((k * 2 * Math.PI) / 3) * w(y), y, Math.sin((k * 2 * Math.PI) / 3) * w(y)];
  for (let k = 0; k < 3; k++) {
    bits.push(beam(corner(k, 0), corner(k, h), 0.045));
    for (let j = 0; j < 10; j++) bits.push(beam(corner(k, (j * h) / 10), corner(k + 1, ((j + 1) * h) / 10), 0.022));
  }
  bits.push(beam([0, h, 0], [0, h + 1, 0], 0.035));
  mast.add(mesh(merge(bits), steel({ color: "#c8c3b4" })));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), glow("#ffb02e", 4));
  tip.position.y = h + 1;
  mast.add(tip);
  const rings = [0, 1, 2, 3].map(() => {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 72).rotateX(Math.PI / 2), glow("#fff4dc", 1.8, { transparent: true, depthWrite: false }));
    r.position.y = h + 1;
    mast.add(r);
    return r;
  });
  box3.group.add(mast);

  return (t) => {
    const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 1.9)), 6);
    const sub = Math.pow(Math.max(0, Math.sin(t * Math.PI * 3.8 + 1)), 3);
    cones.forEach((c, i) => (c.children[1].position.z = c.children[2].position.z = (i % 2 ? sub * 0.03 : beat * 0.06)));
    for (let i = 0; i < F; i++) {
      const x = -0.84 + (i * 1.68) / (F - 1);
      const lv = 0.12 + 0.42 * Math.abs(Math.sin(t * (2.1 + (i % 4) * 0.7) + i * 1.3)) * (0.5 + 0.5 * beat) + 0.1 * sub;
      put(meters, i, x * 0.9, 0.98, -0.2, 1, lv, 1);
      const q = 0.14 * Math.sin(t * 0.35 + i * 1.9);
      put(faders, i, x, 0.9 - q * 0.2, 0.22 + q, 1, 1, 1, 0.2);
    }
    meters.instanceMatrix.needsUpdate = faders.instanceMatrix.needsUpdate = true;
    rings.forEach((r, i) => {
      const u = (t * 0.28 + i / 4) % 1;
      r.scale.setScalar(0.1 + u * 7);
      r.material.opacity = (1 - u) * (1 - u) * 0.85;
    });
  };
}

/* School Management: a classroom whose timetable keeps rearranging itself */
function school(stage) {
  const cols = 6;
  const rows = 5;
  stage.add(mesh(merge([box(3.5, 1.46, 0.06, 0, 1.28, -0.92, 1), box(3.64, 0.07, 0.1, 0, 2.03, -0.9, 2.2), box(3.64, 0.07, 0.16, 0, 0.53, -0.87, 2.2)]), plain({ color: "#2f4a40", vertexColors: true, roughness: 0.92 })));
  const N = cols * rows - 6;
  const tiles = instanced(new RoundedBoxGeometry(0.5, 0.22, 0.07, 2, 0.02), plain({ roughness: 0.5 }), N);
  const pal = ["#e2a53a", "#e8dfcb", "#6fa0b5", "#c46a45", "#9db48f"].map((c) => new THREE.Color(c));
  for (let i = 0; i < N; i++) tiles.setColorAt(i, pal[(i * 7) % 5]);
  stage.add(tiles);
  const cell = (k) => [(-(cols - 1) / 2 + (k % cols)) * 0.55, 1.82 - Math.floor(k / cols) * 0.265];
  const slots = Array.from({ length: N }, (_, i) => i);
  const free = Array.from({ length: 6 }, (_, i) => N + i);
  const r = rng(12);
  for (let i = 0; i < 60; i++) {
    const a = Math.floor(r() * N);
    const b = Math.floor(r() * 6);
    [slots[a], free[b]] = [free[b], slots[a]];
  }
  const moves = [];
  let last = -1;

  // desks and pupils
  const D = 12;
  const desk = merge([box(0.5, 0.035, 0.3, 0, 0.33, 0, 1), ...[-0.22, 0.22].flatMap((x) => [box(0.025, 0.32, 0.025, x, 0.16, 0.12, 0.4), box(0.025, 0.32, 0.025, x, 0.16, -0.12, 0.4)]), box(0.2, 0.012, 0.15, 0.02, 0.356, 0, 1.25)]);
  const desks = instanced(desk, plain({ color: "#c99a5e", vertexColors: true }), D);
  const kids = instanced(pawnGeo(), plain({ vertexColors: true, roughness: 0.42 }), D);
  const at = (i) => [-2.05 + (i % 4) * 1.36, -0.32 + Math.floor(i / 4) * 0.52];
  for (let i = 0; i < D; i++) {
    const [x, z] = at(i);
    put(desks, i, x, 0, z);
    kids.setColorAt(i, new THREE.Color(["#24405f", "#1f6f73", "#e8dfcb", "#7d2f25"][(i * 5) % 4]));
  }
  stage.add(desks, kids);
  return (t) => {
    const k = Math.floor(t / 0.85);
    if (k !== last) {
      last = k;
      const a = Math.floor(r() * N);
      const b = Math.floor(r() * 6);
      moves[a] = { from: slots[a], t0: t };
      [slots[a], free[b]] = [free[b], slots[a]];
    }
    for (let i = 0; i < N; i++) {
      const [x, y] = cell(slots[i]);
      const m = moves[i];
      const u = m ? easeInOut(clamp((t - m.t0) / 0.8)) : 1;
      const [fx, fy] = m ? cell(m.from) : [x, y];
      put(tiles, i, lerp(fx, x, u), lerp(fy, y, u), -0.85 + Math.sin(u * Math.PI) * 0.22);
    }
    tiles.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < D; i++) {
      const [x, z] = at(i);
      const up = Math.pow(Math.max(0, Math.sin(t * 0.9 + i * 2.4)), 18) * 0.12;
      put(kids, i, x, 0.02 + up, z + 0.2, 0.92, 0.92, 0.92);
    }
    kids.instanceMatrix.needsUpdate = true;
  };
}

/* Online Exam: papers are scanned and graded while the clock runs */
function exam(stage) {
  const sheet = (graded) =>
    canvasTexture(256, 340, (c, w, h) => {
      c.fillStyle = "#fdfaf1";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#857f70";
      for (let i = 0; i < 7; i++) {
        c.fillRect(64, 46 + i * 38, 120 + ((i * 47) % 46), 9);
        c.strokeStyle = "#5d584c";
        c.lineWidth = 3;
        c.strokeRect(28, 40 + i * 38, 20, 20);
        if (graded) {
          c.strokeStyle = i === 4 ? "#b23a1e" : "#1f6f53";
          c.lineWidth = 7;
          c.beginPath();
          if (i === 4) {
            c.moveTo(28, 40 + i * 38);
            c.lineTo(48, 60 + i * 38);
            c.moveTo(48, 40 + i * 38);
            c.lineTo(28, 60 + i * 38);
          } else {
            c.moveTo(27, 50 + i * 38);
            c.lineTo(37, 60 + i * 38);
            c.lineTo(54, 36 + i * 38);
          }
          c.stroke();
        }
      }
      if (graded) {
        c.strokeStyle = "#1f6f53";
        c.lineWidth = 8;
        c.beginPath();
        c.ellipse(198, 292, 40, 28, -0.2, 0, 7);
        c.stroke();
      }
    });
  const N = 15;
  const front = instanced(new THREE.PlaneGeometry(0.46, 0.61), plain({ map: sheet(false) }), N, false);
  const back = instanced(new THREE.PlaneGeometry(0.46, 0.61).rotateY(Math.PI), plain({ map: sheet(true) }), N, false);
  const wire = mesh(merge([0, 1, 2].map((i) => box(5.2, 0.012, 0.012, -0.0, 2.04 - i * 0.66, -0.5 + i * 0.28))), steel({ color: "#4a4a48" }), false);
  stage.add(front, back, wire);

  // big clock, floor standing
  const clock = new THREE.Group();
  clock.position.set(2.02, 1.2, 0.52);
  clock.rotation.y = -0.35;
  const face = canvasTexture(512, 512, (c) => {
    c.fillStyle = "#fbf6ea";
    c.beginPath();
    c.arc(256, 256, 256, 0, 7);
    c.fill();
    c.fillStyle = "#1c1d1d";
    for (let i = 0; i < 60; i++) {
      c.save();
      c.translate(256, 256);
      c.rotate((i * Math.PI) / 30);
      const big = i % 5 === 0;
      c.fillRect(big ? -6 : -2, -236, big ? 12 : 4, big ? 42 : 18);
      c.restore();
    }
  });
  clock.add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.14, 48).rotateX(Math.PI / 2), plain({ color: "#b03f22" })));
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.54, 48), plain({ map: face }));
  dial.position.z = 0.075;
  const hand = (w, l, c) => {
    const m = mesh(new THREE.BoxGeometry(w, l, 0.015).translate(0, l * 0.42, 0), plain({ color: c }), false);
    m.position.z = 0.09;
    clock.add(m);
    return m;
  };
  clock.add(dial);
  const hh = hand(0.045, 0.3, "#1c1d1d");
  const mm = hand(0.03, 0.46, "#1c1d1d");
  const ss = hand(0.014, 0.5, "#b03f22");
  clock.add(mesh(merge([beam([-0.3, -0.5, 0], [-0.42, -1.2, 0.1], 0.06), beam([0.3, -0.5, 0], [0.42, -1.2, 0.1], 0.06)]), plain({ color: "#2b2c2c" })));
  stage.add(clock);

  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 2.0, 0.025), glow("#7fe9d2", 3.2));
  const sheetGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 2.0), glow("#5fd9c2", 0.8, { transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
  bar.position.set(0, 1.06, 0.34);
  stage.add(bar, sheetGlow);
  return (t) => {
    const cyc = 9;
    const u = (t % cyc) / cyc;
    const dir = Math.floor(t / cyc) % 2; // one pass grades, the next hands out fresh papers
    const bx = lerp(-2.9, 2.9, easeInOut(clamp(u * 1.35)));
    bar.position.x = bx;
    sheetGlow.position.set(bx - 0.28, 1.06, 0.34);
    for (let i = 0; i < N; i++) {
      const c = i % 5;
      const r = Math.floor(i / 5);
      const x = -2.2 + c * 0.82 + r * 0.06;
      const y = 1.7 - r * 0.66;
      const z = -0.5 + r * 0.28;
      const flip = smooth(clamp((bx - x) / 0.6));
      const ry = (dir + flip) * Math.PI;
      const sway = Math.sin(t * 1.3 + i) * 0.03;
      put(front, i, x, y, z, 1, 1, 1, sway, ry);
      put(back, i, x, y, z, 1, 1, 1, sway, ry);
    }
    front.instanceMatrix.needsUpdate = back.instanceMatrix.needsUpdate = true;
    ss.rotation.z = -Math.floor(t) * (Math.PI / 30);
    mm.rotation.z = -t * 0.02 - 1.1;
    hh.rotation.z = -t * 0.0017 + 0.9;
  };
}

/* Voice Agent: speech becomes a waveform, the waveform opens windows */
function voice(stage) {
  const N = 41;
  const bars = instanced(new RoundedBoxGeometry(0.075, 1, 0.16, 2, 0.03), glow("#ffffff", 1.5), N, false);
  const hot = new THREE.Color("#ffb45c");
  const cool = new THREE.Color("#6fc3d6");
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) bars.setColorAt(i, c.lerpColors(hot, cool, Math.abs(i / (N - 1) - 0.5) * 2));
  stage.add(bars);
  const win = (kind) =>
    canvasTexture(320, 220, (x, w, h) => {
      x.fillStyle = "#f4eee0";
      x.fillRect(0, 0, w, h);
      x.fillStyle = "#24405f";
      x.fillRect(0, 0, w, 34);
      x.fillStyle = "#f4eee0";
      for (let i = 0; i < 3; i++) x.fillRect(14 + i * 22, 11, 12, 12);
      x.fillStyle = "#b9b09b";
      if (kind === 0) for (let i = 0; i < 6; i++) x.fillRect(22, 56 + i * 25, 110 + ((i * 61) % 150), 10);
      if (kind === 1) for (let i = 0; i < 8; i++) x.fillRect(24 + (i % 4) * 72, 58 + Math.floor(i / 4) * 76, 54, 54);
      if (kind === 2) {
        x.fillStyle = "#1c2326";
        x.fillRect(14, 48, w - 28, h - 62);
        x.fillStyle = "#8fe0b0";
        for (let i = 0; i < 5; i++) x.fillRect(30, 66 + i * 26, 60 + ((i * 83) % 170), 9);
      }
    });
  const wins = [[-1.75, 1.5, -0.62, 0.22], [0.1, 1.62, -0.78, 0], [1.85, 1.46, -0.62, -0.22]].map(([x, y, z, ry], i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.92, 0.035), [0, 1, 2, 3, 4, 5].map((f) => (f === 4 ? glow("#ffffff", 0.85, { map: win(i) }) : plain({ color: "#2b3034" }))));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    stage.add(m);
    return m;
  });
  const mic = new THREE.Group();
  mic.position.set(0, 0, 0.72);
  mic.add(mesh(new THREE.CapsuleGeometry(0.15, 0.22, 8, 24).translate(0, 0.72, 0), steel({ color: "#d8d2c4", metalness: 0.75, roughness: 0.32 })));
  mic.add(mesh(merge([tint(new THREE.TorusGeometry(0.22, 0.02, 8, 28, Math.PI).rotateZ(Math.PI).translate(0, 0.7, 0), 1), tint(new THREE.CylinderGeometry(0.018, 0.018, 0.4, 8).translate(0, 0.28, 0), 1), tint(new THREE.CylinderGeometry(0.2, 0.22, 0.05, 28).translate(0, 0.03, 0), 1)]), steel({ color: "#3a3d3f" })));
  stage.add(mic);
  return (t) => {
    // phrases, with breaths between them
    const phrase = smooth(ramp(Math.sin(t * 0.9), -0.35, 0.35));
    for (let i = 0; i < N; i++) {
      const x = (i / (N - 1) - 0.5) * 5;
      const env = Math.exp(-Math.pow(x / 1.9, 2));
      const a = Math.abs(Math.sin(i * 0.63 + t * 5.1) * 0.6 + Math.sin(i * 1.41 - t * 7.3) * 0.4);
      const h = 0.06 + (0.05 + a * 1.15) * env * (0.38 + 0.62 * phrase);
      put(bars, i, x, 0.78, 0.18, 1, h, 1);
    }
    bars.instanceMatrix.needsUpdate = true;
    wins.forEach((w, i) => {
      const u = (t * 0.143 + i * 0.333) % 1;
      const s = easeOut(ramp(u, 0, 0.08)) * (1 - smooth(ramp(u, 0.82, 0.9)));
      w.scale.setScalar(Math.max(0.001, s));
    });
  };
}

/* AI Slides: documents go into the press, slides come out */
function slides(stage) {
  stage.add(mesh(merge(Array.from({ length: 26 }, (_, i) => box(0.62, 0.02, 0.82, -2.25 + Math.sin(i * 4.1) * 0.025, 0.02 + i * 0.0235, 0.1 + Math.cos(i * 2.7) * 0.03, 0.9 + (i % 3) * 0.05))), plain({ color: "#f3ecdc", vertexColors: true })));
  // the press
  const press = [];
  for (const z of [-0.62, 0.82]) press.push(box(0.62, 1.5, 0.16, -0.45, 0.75, z, 1));
  press.push(box(0.8, 0.14, 1.7, -0.45, 1.52, 0.1, 1), box(0.74, 0.24, 1.7, -0.45, 0.14, 0.1, 0.85));
  stage.add(mesh(merge(press), plain({ color: "#24405f", vertexColors: true, roughness: 0.45 })));
  const rollers = [0.98, 0.52].map((y) => {
    const g = new THREE.Group();
    g.position.set(-0.45, y, 0.1);
    const geo = merge([tint(new THREE.CylinderGeometry(0.21, 0.21, 1.26, 28).rotateX(Math.PI / 2), 1), ...[0, 1, 2, 3, 4, 5].map((i) => box(0.02, 0.02, 1.26, Math.cos(i * 1.047) * 0.212, Math.sin(i * 1.047) * 0.212, 0, 0.3))]);
    g.add(mesh(geo, steel({ color: "#c7bfae", vertexColors: true, metalness: 0.5, roughness: 0.35 })));
    stage.add(g);
    return g;
  });
  stage.add(mesh(merge([box(1.5, 0.04, 1.0, -1.5, 0.71, 0.1, 1), box(2.3, 0.04, 1.0, 1.2, 0.71, 0.1, 1), ...[-2.1, 0.4, 2.2].map((x) => box(0.05, 0.7, 0.9, x, 0.35, 0.1, 0.6))]), plain({ color: "#b98d55", vertexColors: true })));

  const doc = canvasTexture(200, 260, (c, w, h) => {
    c.fillStyle = "#fcf8ee";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#a9a28f";
    for (let i = 0; i < 13; i++) c.fillRect(20, 22 + i * 17, i % 5 === 4 ? 84 : 158, 6);
  });
  const deck = (k) =>
    canvasTexture(384, 216, (c, w, h) => {
      const [bg, a, b] = [["#1f6f73", "#f3ecdc", "#e9b04a"], ["#f6efdf", "#24405f", "#c4552f"], ["#e2a53a", "#1b1d1e", "#fff7e4"]][k];
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);
      c.fillStyle = a;
      c.fillRect(26, 26, 170, 20);
      c.fillRect(26, 56, 110, 10);
      c.fillStyle = b;
      if (k === 0) [60, 96, 78, 126].forEach((v, i) => c.fillRect(210 + i * 38, 190 - v, 26, v));
      if (k === 1) {
        c.beginPath();
        c.moveTo(286, 118);
        c.arc(286, 118, 66, -1.57, 2.6);
        c.fill();
        c.fillStyle = a;
        c.beginPath();
        c.moveTo(286, 118);
        c.arc(286, 118, 66, 2.6, 4.71);
        c.fill();
      }
      if (k === 2) {
        c.lineWidth = 10;
        c.strokeStyle = a;
        c.beginPath();
        c.moveTo(30, 176);
        c.lineTo(120, 128);
        c.lineTo(210, 148);
        c.lineTo(350, 70);
        c.stroke();
      }
    });
  const inMat = plain({ map: doc, side: THREE.DoubleSide });
  const docs = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.74).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), inMat);
    stage.add(m);
    return m;
  });
  const outs = [0, 1, 2].map((k) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.72, 0.03), [0, 1, 2, 3, 4, 5].map((f) => (f === 4 ? plain({ map: deck(k), roughness: 0.4 }) : plain({ color: "#efe7d6" }))));
    m.castShadow = true;
    stage.add(m);
    return m;
  });
  const D = 3.1;
  return (t) => {
    rollers[0].rotation.z = t * 1.6;
    rollers[1].rotation.z = -t * 1.6;
    docs.forEach((m, i) => {
      const u = ((t / D + i) % 3) / 3;
      const k = u * 3; // travels for one beat, waits two
      m.visible = k < 1;
      m.position.set(lerp(-2.2, -0.5, smooth(clamp(k))), 0.76, 0.1);
    });
    outs.forEach((m, i) => {
      const k = ((t / D + i) % 3 + 3) % 3;
      // beat 1: out of the press and upright. beats 2 and 3: on show, sliding along
      const a = smooth(ramp(k, 0.85, 1.35));
      const b = smooth(ramp(k, 1.6, 2.1));
      const c = 1 - smooth(ramp(k, 2.75, 3));
      m.visible = k > 0.85;
      const up = smooth(ramp(k, 1.05, 1.45));
      m.position.set(lerp(-0.5, 0.75, a) + b * 1.25, 0.76 + up * 0.4, 0.1 + up * 0.1 - b * 0.18);
      m.rotation.x = lerp(-Math.PI / 2, -0.12, up);
      m.rotation.y = -0.06 - b * 0.1;
      m.scale.setScalar(Math.max(0.001, c));
    });
  };
}

export const DIORAMAS = { ticketflow: queue, "web-radio": radio, "school-management": school, "online-exam": exam, "voice-agent": voice, "ai-slides": slides };
