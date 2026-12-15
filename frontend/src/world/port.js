import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { air, AIR_PARS, glow, NOISE, PAINTS, plain, stackPaint, steel, weather } from "./materials";
import { beam, box, closedGeometry, H, L20, L40, strip, tint, W } from "./container";
import { canvasTexture, fitFont, label, setFont } from "./lettering";
import { WATER_Y } from "./water";

// Deterministic random: the port is identical on every visit
export function rng(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const merge = (list) => mergeGeometries(list.map(strip));
export const mesh = (geo, mat, cast = true, receive = true) => {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
};

/** Multiply a geometry's vertex colours by a paint, so differently painted parts can share one draw. */
export function painted(geo, color) {
  const c = new THREE.Color(color);
  const a = geo.attributes.color;
  for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) * c.r, a.getY(i) * c.g, a.getZ(i) * c.b);
  return geo;
}

/* ---------------------------------------------------------------- stacks */

const MIX = ["ochre", "teal", "navy", "cream", "oxblood", "sage", "sky", "graphite", "navy", "oxblood", "cream"];

/** items: {x,y,z,ry,color} → one instanced draw per container length */
export function instancedStacks(items, L) {
  const geo = closedGeometry(L);
  const im = new THREE.InstancedMesh(geo, stackPaint(), items.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const c = new THREE.Color();
  items.forEach((it, i) => {
    q.setFromAxisAngle(up, it.ry ?? 0);
    m.compose(new THREE.Vector3(it.x, it.y, it.z), q, one);
    im.setMatrixAt(i, m);
    im.setColorAt(i, c.set(PAINTS[it.color] ?? it.color));
  });
  im.castShadow = im.receiveShadow = true;
  im.computeBoundingSphere();
  return im;
}

/* ---------------------------------------------------------------- quay */

export const QUAY_END = 46; // the bow hangs out past the end of the quay

export function makeQuay() {
  const g = new THREE.Group();
  const ground = weather(new THREE.MeshStandardMaterial({ color: "#8b867b", roughness: 0.9 }), {
    key: "quay",
    surface: /* glsl */ `
      vec2 p = vW.xz;
      float a = n3(vec3(p*.09,1.)), b = n3(vec3(p*.6,2.)), f = n3(vec3(p*5.,3.));
      diffuseColor.rgb *= .74+.3*a+.14*b+.08*f;
      vec2 j = abs(fract(p/vec2(7.5,7.5)+.5)-.5)*7.5;
      diffuseColor.rgb *= mix(.66,1.,smoothstep(.02,.07,min(j.x,j.y)));
      float lane = smoothstep(.75,.2,abs(abs(p.y-14.)-1.15)) + smoothstep(.75,.2,abs(abs(p.y-29.)-1.15));
      diffuseColor.rgb *= 1.-.2*lane*(.5+.5*b);
      float wear = smoothstep(.28,.5,n3(vec3(p*2.2,9.)));
      vec3 yel = vec3(.74,.47,.07), wht = vec3(.72,.71,.66);
      float l1 = smoothstep(.1,.07,abs(p.y-1.6));
      float l2 = smoothstep(.08,.05,abs(p.y-9.)) + smoothstep(.08,.05,abs(p.y-20.));
      float dash = step(.5,fract(p.x/6.))*smoothstep(.08,.05,abs(p.y-14.5));
      diffuseColor.rgb = mix(diffuseColor.rgb, yel, l1*wear*.9);
      diffuseColor.rgb = mix(diffuseColor.rgb, wht, (l2+dash)*wear*.75);
      float puddle = smoothstep(.63,.72,n3(vec3(p*.13,4.))*.8+b*.2);
      diffuseColor.rgb *= 1.-.45*puddle;`,
    rough: "roughnessFactor = mix(roughnessFactor, .06, puddle*.9);",
  });
  const W0 = 420;
  const cx = QUAY_END - W0 / 2;
  const slab = mesh(new THREE.PlaneGeometry(W0, 190).rotateX(-Math.PI / 2).translate(cx, 0, 95), ground, false);
  const wall = mesh(
    merge([box(W0, 7, 0.6, cx, -3.52, 0.3, 0.6), box(0.6, 7, 190, QUAY_END - 0.3, -3.52, 95, 0.6), box(W0, 0.3, 0.7, cx, 0.12, 0.35, 1.15)]),
    weather(new THREE.MeshStandardMaterial({ color: "#8d887c", vertexColors: true, roughness: 0.95 }), {
      key: "wall",
      surface: /* glsl */ `
        float big = n3(vW*.3), st = n3(vec3(vW.x*1.7+vW.z*1.7, vW.y*.3, 2.));
        diffuseColor.rgb *= .7+.4*big;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.55,.62,.5), smoothstep(-1.1,-2.3,vW.y+st*.9)); // weed at the tide line
        float u = fract((vW.x+vW.z)/6.); diffuseColor.rgb *= mix(.6,1.,smoothstep(.0,.012,min(u,1.-u)));`,
      glow: /* glsl */ `
        vec2 q = vec2((vW.x+vW.z)*.6, vW.y*1.2);
        float net = pow(1.-abs(n3(vec3(q*1.3,uTime*.55))-n3(vec3(q*1.3+9.7,uTime*.5+4.))),14.);
        totalEmissiveRadiance += (diffuseColor.rgb*.8+.03)*uSunFog*net*exp(-max(vW.y+3.,0.)*.8)*.8*(1.-.5*uNight);`,
    }),
    false,
  );
  g.add(slab, wall);

  // crane rails, bollards, fenders
  const rails = [];
  for (const z of [4, 24]) rails.push(box(W0 - 4, 0.06, 0.16, cx, 0.02, z, 1), box(W0 - 4, 0.02, 0.6, cx, 0.006, z, 0.4));
  g.add(mesh(merge(rails), steel({ color: "#5c5d5c", vertexColors: true, metalness: 0.6 }), false));

  const n = 24;
  const lathe = [[0, 0], [0.34, 0], [0.34, 0.06], [0.2, 0.12], [0.17, 0.4], [0.3, 0.5], [0.32, 0.62], [0.2, 0.7], [0, 0.72]];
  const bollard = new THREE.InstancedMesh(new THREE.LatheGeometry(lathe.map(([x, y]) => new THREE.Vector2(x, y)), 14), steel({ color: "#2a2c2d" }), n);
  const fender = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55, 0.55, 2.6, 14), plain({ color: "#1c1c1b", roughness: 0.95 }), n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const x = QUAY_END - 4 - i * 9;
    bollard.setMatrixAt(i, m.makeTranslation(x, 0.02, 0.95));
    fender.setMatrixAt(i, m.makeTranslation(x - 4, -1.7, -0.5));
  }
  bollard.castShadow = true;
  g.add(bollard, fender);
  // the river side, under the murals: fenders in pairs and a bollard between each picture
  const n2 = 18;
  const fender2 = new THREE.InstancedMesh(fender.geometry, fender.material, n2);
  const bollard2 = new THREE.InstancedMesh(bollard.geometry, bollard.material, n2 / 2);
  for (let i = 0; i < n2; i++) {
    const z = 13.5 + Math.floor(i / 2) * 17 + (i % 2 ? 0.75 : -0.75);
    fender2.setMatrixAt(i, m.makeTranslation(QUAY_END + 0.5, -1.7, z));
    if (i % 2) bollard2.setMatrixAt((i - 1) / 2, m.makeTranslation(QUAY_END - 0.8, 0.02, z - 0.75));
  }
  g.add(fender2, bollard2);

  // light masts
  const masts = [];
  const lamps = [];
  for (const x of [-19, -122, -146]) {
    masts.push(beam([x, 0, 31.5], [x, 27, 31.5], 0.34, 0.8), box(4.4, 0.3, 0.4, x, 27, 31.5, 0.7));
    for (const k of [-1.7, -0.6, 0.6, 1.7]) lamps.push(box(0.7, 0.16, 0.5, x + k, 26.75, 31.2));
  }
  g.add(mesh(merge(masts), steel({ color: "#8f938f", vertexColors: true })));
  const lampMat = glow("#ffdca8", 1);
  g.add(mesh(merge(lamps), lampMat, false, false));
  g.userData.lampMat = lampMat;
  return g;
}

/* ---------------------------------------------------------------- cranes */

export function makeCrane(x, { color = "#2f5560", raised = false } = {}) {
  const g = new THREE.Group();
  g.position.x = x;
  const b = [];
  const X = 8.5;
  const top = 34;
  for (const sx of [-X, X]) {
    for (const z of [4, 24]) {
      b.push(beam([sx, 0.9, z], [sx * 0.94, top, z], 1.0, 1, 1.25));
      b.push(box(4.6, 0.8, 0.9, sx * 0.97, 0.85, z, 0.55));
      for (const k of [-1.6, -0.55, 0.55, 1.6]) b.push(box(0.75, 0.6, 0.42, sx * 0.97 + k, 0.32, z, 0.25));
    }
    b.push(beam([sx * 0.98, 11.5, 4], [sx * 0.98, 11.5, 24], 0.85, 0.95, 1.1));
    b.push(beam([sx * 0.95, top, 4], [sx * 0.95, top, 24], 0.85, 0.95, 1.1));
    b.push(beam([sx * 0.97, 11.9, 24], [sx * 0.95, top - 0.6, 4.6], 0.42, 0.9));
  }
  for (const z of [4, 24]) {
    b.push(beam([-X, 11.5, z], [X, 11.5, z], 0.8, 0.95, 1.2));
    b.push(beam([-X, top, z], [X, top, z], 0.8, 0.95, 1.2));
  }
  // girder, A-frame, machinery house
  for (const sx of [-2.6, 2.6]) {
    b.push(box(0.55, 1.7, 46, sx, top + 1.3, 21, 1));
    b.push(beam([sx * 1.6, top, 4.5], [sx * 0.5, 52, 5.5], 0.6, 1));
    b.push(beam([sx * 1.6, top, 24], [sx * 0.5, 52, 5.5], 0.42, 0.95));
  }
  b.push(box(7, 4.2, 9, 0, top + 4.3, 30, 1.25), box(7.3, 0.3, 9.4, 0, top + 6.5, 30, 0.8), box(2, 0.7, 1, 0, 52, 5.5, 0.9));
  // boom over the ship
  const boom = [];
  const len = 46;
  for (const sx of [-2.6, 2.6]) boom.push(box(0.5, 1.6, len, sx, 0, -len / 2, 1), box(0.16, 0.16, len, sx * 1.35, 1.6, -len / 2, 0.8));
  for (let i = 0; i <= 8; i++) boom.push(box(5.2, 0.4, 0.4, 0, 0.6, -1 - (i * (len - 2)) / 8, 0.9));
  const tip = [];
  for (let i = 0; i < 4; i++) tip.push(tint(box(6.1, 1.75, 1.1, 0, 0, -len + 0.6 + i * 2.2), i % 2 ? 1 : 0.5, i % 2 ? 1 : 0.13, i % 2 ? 1 : 0.1));
  const mat = steel({ vertexColors: true });
  const boomGeo = merge([painted(merge(boom), color), painted(merge(tip), "#e8e2d4")]);
  boomGeo.applyMatrix4(new THREE.Matrix4().makeRotationX(raised ? 1.12 : 0).setPosition(0, top + 1.3, -1.5));

  const stays = [];
  for (const sx of [-1.3, 1.3]) {
    if (!raised) for (const z of [-20, -42]) stays.push(beam([sx, 52, 5.5], [sx * 2, top + 2, z], 0.16, 0.75));
    stays.push(beam([sx, 52, 5.5], [sx * 2, top + 2, 42], 0.16, 0.75));
  }
  g.add(mesh(merge([painted(merge([...b, ...stays]), color), boomGeo]), mat));

  // trolley, cab, ropes, spreader
  const trolley = new THREE.Group();
  const cab = merge([box(6, 0.7, 4.2, 0, 0, 0, 0.8), box(2.2, 2.3, 2.4, 4.2, -2, 1.8, 1.3)]);
  trolley.add(mesh(merge([painted(cab, color), painted(box(1.9, 1.1, 2.45, 4.25, -2.1, 1.85), "#16222a")]), mat));
  const spreader = new THREE.Group();
  const sp = [box(5.9, 0.28, 0.5, 0, 0.5, 0, 1), box(3, 0.6, 1.3, 0, 0.9, 0, 0.9)];
  for (const sx of [-1, 1]) {
    sp.push(box(0.26, 0.24, W, sx * (L20 / 2 - 0.12), 0.42, 0, 1));
    for (const sz of [-1, 1]) sp.push(box(0.18, 0.42, 0.18, sx * (L20 / 2 - 0.1), 0.2, sz * (W / 2 - 0.1), 0.5));
  }
  spreader.add(mesh(merge(sp), plain({ color: "#d9a022", vertexColors: true })));
  const lines = [];
  for (const sx of [-1.1, 1.1]) for (const sz of [-0.55, 0.55]) lines.push(tint(new THREE.CylinderGeometry(0.035, 0.035, 1, 5).translate(sx, 0.5, sz), 1));
  const ropes = mesh(merge(lines), plain({ color: "#25282a" }), true, false);
  ropes.position.y = 1.2;
  spreader.add(ropes);
  g.add(trolley, spreader);
  for (const o of [trolley, spreader, ropes]) o.userData.moves = true;
  g.userData = {
    trolley,
    spreader,
    /** put the spreader's twistlocks at world height y, over the quay at z */
    place(z, y, sway = 0) {
      trolley.position.set(0, top + 0.2, z);
      spreader.position.set(sway, y, z);
      spreader.rotation.z = -sway * 0.02;
      const l = Math.max(0.1, top - y - 1.2);
      ropes.scale.y = l;
    },
  };
  g.userData.place(14, 22);
  return g;
}

/* ---------------------------------------------------------------- ship */

export const SHIP = { stern: -134, bow: 74, z: -17.5, beam: 15, deck: 9 };

// Half-breadth of the hull at station x and height y (world units)
export function halfBreadth(x, y) {
  const { stern, bow, beam: B, deck } = SHIP;
  const h = Math.max(0, (y - WATER_Y + 1) / (deck - WATER_Y + 1)); // 0 below the waterline, 1 at deck
  const stem = bow - (1 - h) * 9 - Math.pow(1 - h, 3) * 4; // raked stem
  const taper = 34 + (1 - h) * 26; // finer lines low down
  const f = Math.min(1, Math.max(0, (stem - x) / taper));
  const fore = Math.pow(Math.sin((f * Math.PI) / 2), 0.72 + (1 - h) * 0.55);
  const a = Math.min(1, Math.max(0, (x - stern) / 22));
  const aft = 0.9 + 0.1 * Math.sin((a * Math.PI) / 2) - (1 - h) * (1 - a) * 0.5;
  return B * fore * aft;
}

export const hullPoint = (x, y, side = 1) => new THREE.Vector3(x, y, SHIP.z + side * halfBreadth(x, y));

export function hullNormal(x, y, side = 1) {
  const dx = hullPoint(x + 0.2, y, side).sub(hullPoint(x - 0.2, y, side));
  const dy = hullPoint(x, y + 0.2, side).sub(hullPoint(x, y - 0.2, side));
  return dx.cross(dy).normalize().multiplyScalar(side);
}

const BAYS = [-124, -110.6, -97.2, -83.8, -70.4, -57, -43.6, -30.2, 6, 19.4, 32.8, 46.2];

export function makeShip() {
  const ship = new THREE.Group();
  const { stern, bow, z: Z, beam: B, deck } = SHIP;
  const xs = [];
  for (let i = 0; i <= 90; i++) {
    const u = i / 90;
    xs.push(stern + (bow - stern) * (u < 0.5 ? u * 1.3 : 0.65 + (u - 0.5) * 0.7));
  }
  const ys = [-4, -3, -1.4, 0.5, 2.5, 4.5, 6.5, 8, deck, 10.3];
  const cols = ys.length;
  const pos = [];
  const idx = [];
  for (const s of [1, -1])
    for (const x of xs)
      for (const y of ys) {
        const p = hullPoint(x, Math.min(y, deck), s);
        // the bulwark rises towards the bow
        const yy = y > deck ? deck + 1.15 + Math.pow(Math.max(0, (x - 40) / 34), 2) * 2.2 : y;
        pos.push(p.x, yy, p.z);
      }
  const half = xs.length * cols;
  for (let s = 0; s < 2; s++)
    for (let i = 0; i < xs.length - 1; i++)
      for (let j = 0; j < cols - 1; j++) {
        const a = s * half + i * cols + j;
        const p = a + cols;
        if (s === 0) idx.push(a, p, p + 1, a, p + 1, a + 1);
        else idx.push(a, p + 1, p, a, a + 1, p + 1);
      }
  for (let j = 0; j < cols - 1; j++) idx.push(j, j + 1, half + j + 1, j, half + j + 1, half + j); // transom
  const hg = new THREE.BufferGeometry();
  hg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  hg.setIndex(idx);
  hg.computeVertexNormals();
  const hullMat = weather(new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.46, metalness: 0.1, side: THREE.DoubleSide }), {
    key: "hull",
    surface: /* glsl */ `
      float big=n3(vL*.12), st=n3(vec3(vL.x*1.4,vL.y*.12,1.)), fi=n3(vL*3.);
      vec3 navy=vec3(.022,.062,.1), red=vec3(.23,.035,.02);
      vec3 c = mix(red,navy,smoothstep(-1.45,-1.35,vL.y));
      c = mix(c, vec3(.75,.73,.68), smoothstep(-1.42,-1.36,vL.y)*smoothstep(-1.1,-1.16,vL.y));
      c *= .8+.5*big;
      c = mix(c, c*1.6+.02, smoothstep(.5,.9,st)*.5);
      c = mix(c, vec3(.16,.07,.035), smoothstep(.7,.86,st*.55+fi*.3+smoothstep(1.,-3.,vL.y)*.22)*.8);
      vec2 s = abs(fract(vec2(vL.x/8.,vL.y/2.4))-.5);
      c *= mix(.82,1.,smoothstep(.0,.012,.5-max(s.x,s.y)));
      diffuseColor.rgb = c;`,
    // sunlight thrown back up by the river, rippling on the plates
    glow: /* glsl */ `
      vec2 q = vec2(vL.x*.55 + vL.z*.35, vL.y*1.25);
      float ca = n3(vec3(q*1.3, uTime*.55)), cb = n3(vec3(q*1.3+9.7, uTime*.5+4.));
      float net = pow(1.-abs(ca-cb),14.);
      float fall = exp(-max(vL.y+3.,0.)*.26);
      totalEmissiveRadiance += (diffuseColor.rgb*.75+.04)*uSunFog*net*fall*2.1*(1.-.5*uNight);`,
  });
  ship.add(mesh(hg, hullMat));

  // deck
  const ds = new THREE.Shape();
  const edge = xs.map((x) => [x, halfBreadth(x, deck) - 0.1]);
  edge.forEach(([x, h], i) => (i ? ds.lineTo(x, h) : ds.moveTo(x, h)));
  [...edge].reverse().forEach(([x, h]) => ds.lineTo(x, -h));
  const dg = new THREE.ShapeGeometry(ds).rotateX(-Math.PI / 2).translate(0, deck - 0.05, Z);


  // hatch coamings and lashing bridges between bays
  const bits = [];
  for (const x of BAYS) {
    const hb = halfBreadth(x + 6, deck) - 1.6;
    bits.push(box(12.4, 1, hb * 2, x, deck + 0.5, Z, 0.75));
    if (x === -70.4 || x === -57) continue; // clear deck for the slides chapter
    for (const s of [-1, 1]) bits.push(beam([x + 6.7, deck, Z + s * hb], [x + 6.7, deck + 6.4, Z + s * hb], 0.28, 0.9));
    bits.push(box(0.5, 0.16, hb * 2, x + 6.7, deck + 6.4, Z, 0.9), box(0.5, 0.16, hb * 2, x + 6.7, deck + 3.4, Z, 0.9));
  }
  ship.add(mesh(merge(bits), steel({ color: "#6d6f6b", vertexColors: true })));

  // accommodation block, forward of midships
  const hx = -12;
  const blk = [];
  for (let i = 0; i < 7; i++) {
    blk.push(box(11 - i * 0.35, 2.7, 24 - i * 0.7, hx, deck + 1.5 + i * 2.8, Z, 1));
    blk.push(box(11.6 - i * 0.35, 0.14, 24.9 - i * 0.7, hx, deck + 2.95 + i * 2.8, Z, 0.8));
  }
  blk.push(box(8, 2.9, 31, hx, deck + 21.3, Z, 1), box(8.6, 0.3, 31.6, hx, deck + 22.9, Z, 0.85));
  blk.push(beam([hx, deck + 23, Z], [hx, deck + 33, Z], 0.5, 0.8), box(0.4, 0.4, 7, hx, deck + 29, Z, 0.8), box(0.5, 0.35, 4.4, hx, deck + 32, Z, 0.8));
  const house = [painted(merge(blk), "#d9d3c4"), painted(tint(dg, 1), "#5d3129")];
  const win = [];
  for (let i = 0; i < 7; i++)
    for (const s of [-1, 1]) {
      for (let k = -4; k <= 4; k++) win.push(box(0.1, 0.9, 1.1, hx + s * (5.52 - i * 0.175), deck + 1.8 + i * 2.8, Z + k * 2.3));
      for (let k = -1; k <= 1; k++) win.push(box(1.1, 0.9, 0.1, hx + k * 2.6, deck + 1.8 + i * 2.8, Z + s * (12.03 - i * 0.35)));
    }
  win.push(box(8.1, 1.2, 30, hx, deck + 21.7, Z));
  const winMat = weather(new THREE.MeshStandardMaterial({ color: "#16242c", roughness: 0.12 }), {
    key: "windows",
    glow: "float on = step(.45, h31(floor(vW*vec3(.6,.36,.44)))); totalEmissiveRadiance += vec3(1.,.66,.3)*on*uNight*1.6;",
  });
  ship.add(mesh(merge(win), winMat, false));

  // funnel, aft
  house.push(painted(merge([box(7, 4.4, 9, -117.4, deck + 8.6, Z, 1), box(7.6, 0.2, 9.6, -117.4, deck + 10.8, Z, 0.85)]), "#d9d3c4"));
  const stackGeo = [tint(new THREE.CylinderGeometry(1.7, 2, 4.2, 20).scale(1.25, 1, 0.85).translate(-117.4, deck + 12.9, Z), 1), tint(new THREE.CylinderGeometry(1.74, 1.78, 1, 20).scale(1.25, 1, 0.85).translate(-117.4, deck + 13.6, Z), 4.2)];
  for (const s of [-0.7, 0, 0.7]) stackGeo.push(tint(new THREE.CylinderGeometry(0.2, 0.2, 1.2, 10).translate(-117.4 + s * 1.2, deck + 15.5, Z), 0.35));
  house.push(painted(merge(stackGeo), "#24414f"));
  ship.add(mesh(merge(house), plain({ vertexColors: true, roughness: 0.65 })));

  // name and port of registry on the stern, as every ship carries them
  const reg = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 4.4),
    weather(new THREE.MeshStandardMaterial({ map: sternLabel(), transparent: true, roughness: 0.6 }), { key: "stern" }),
  );
  reg.rotation.y = -Math.PI / 2;
  reg.position.set(stern - 0.06, 5.1, Z);
  ship.add(reg);

  // the studio's name along the hull, six metres tall
  const name = new THREE.Mesh(
    new THREE.PlaneGeometry(84, 8.6),
    weather(new THREE.MeshStandardMaterial({ map: label("BRADSTUDIO", { w: 2048, h: 210, size: 260, color: "#efe9dc" }), transparent: true, roughness: 0.6 }), {
      key: "hullname",
      surface: "diffuseColor.a *= .78+.22*smoothstep(.2,.5,n3(vec3(vW.x*1.4,vW.y*.5,2.)));",
    }),
  );
  name.position.set(-58, 3.9, Z + B + 0.07);
  ship.add(name);

  // cargo
  const r = rng(237);
  const forty = [];
  BAYS.forEach((x, b) => {
    const hb = halfBreadth(x + 6.2, deck) - 1.5;
    const rows = Math.floor((hb * 2) / (W + 0.08));
    for (let c = 0; c < rows; c++) {
      const z = Z + (c - (rows - 1) / 2) * (W + 0.08);
      let tiers = 2 + Math.floor(r() * 2.6);
      if (b > 8) tiers = Math.min(tiers, 3);
      if (b < 2) tiers = 1 + Math.floor(r() * 2); // keep the stern low
      if (b === 2) tiers = 3; // the visitor's box lands on this bay, above everything aft
      if (b === 4 || b === 5) tiers = 2; // a low plateau for the deck chapter
      for (let t = 0; t < tiers; t++)
        forty.push({ x, y: deck + 1 + t * (H + 0.02), z, color: MIX[Math.floor(r() * MIX.length)], ry: r() > 0.5 ? Math.PI : 0 });
    }
  });
  ship.add(instancedStacks(forty, L40));
  return ship;
}
export const deckTop = (tiers) => SHIP.deck + 1 + tiers * (H + 0.02);

const sternLabel = () =>
  canvasTexture(1024, 300, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = "#efe9dc";
    c.textAlign = "center";
    c.textBaseline = "middle";
    fitFont(c, "BRADSTUDIO", w - 20, 170);
    c.fillText("BRADSTUDIO", w / 2, 100);
    setFont(c, 84, { weight: 700 });
    c.fillText("DOUALA", w / 2, 232);
  });

/** Draft marks: on a real bow they read depth. On this one they read years. */
export const YEAR_Y0 = -0.4;
export const YEAR_STEP = 1.66;
export function makeYears(years) {
  const g = new THREE.Group();
  const stick = (geo, x, y, off) => {
    const p = hullPoint(x, y);
    const n = hullNormal(x, y);
    const o = new THREE.Object3D();
    o.position.copy(p).addScaledVector(n, off);
    o.lookAt(p.clone().addScaledVector(n, 5));
    o.updateMatrix();
    return geo.applyMatrix4(o.matrix);
  };
  // all years share one texture and one draw call
  const N = years.length;
  const atlas = canvasTexture(512, 160 * N, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = "#f2ecdf";
    c.textAlign = "center";
    c.textBaseline = "middle";
    years.forEach((yr, i) => {
      fitFont(c, yr, w - 20, 170);
      c.fillText(yr, w / 2, i * 160 + 86);
    });
  });
  const marks = [];
  const ticks = [];
  years.forEach((_, i) => {
    const y = YEAR_Y0 + i * YEAR_STEP;
    const geo = new THREE.PlaneGeometry(3.3, 1.03);
    const uv = geo.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / N);
    marks.push(stick(geo, 52, y, 0.16));
    for (let k = 1; k < 4; k++) {
      const yy = y + (k * YEAR_STEP) / 4;
      if (yy > 8.4) break;
      ticks.push(strip(stick(tint(new THREE.PlaneGeometry(k === 2 ? 1.1 : 0.6, 0.09), 1), 50.65, yy, 0.12)));
    }
  });
  const ink = weather(new THREE.MeshStandardMaterial({ map: atlas, transparent: true, roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }), { key: "year" });
  g.add(new THREE.Mesh(mergeGeometries(marks), ink), new THREE.Mesh(mergeGeometries(ticks), plain({ color: "#e6dfd0", side: THREE.DoubleSide })));
  return g;
}

/* ---------------------------------------------------------------- yard */

// Six blocks, six disciplines. Seen from above they read as one plan.
export const BLOCKS = [
  { id: "frontend", color: "ochre", x: -66, z: 46 },
  { id: "backend", color: "navy", x: -40, z: 46 },
  { id: "automation", color: "teal", x: -14, z: 46 },
  { id: "ai", color: "cream", x: -66, z: 68 },
  { id: "infra", color: "oxblood", x: -40, z: 68 },
  { id: "mobile", color: "sage", x: -14, z: 68 },
];

export function makeYard() {
  const g = new THREE.Group();
  const r = rng(41);
  const blocks = {};
  for (const b of BLOCKS) {
    const items = [];
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 5; j++) {
        const tiers = 1 + Math.floor(r() * 3.4);
        for (let t = 0; t < tiers; t++) {
          const c = new THREE.Color(PAINTS[b.color]).offsetHSL((r() - 0.5) * 0.02, (r() - 0.5) * 0.1, (r() - 0.5) * 0.07);
          items.push({ x: (i - 1) * (L20 + 0.35), y: t * (H + 0.02), z: (j - 2) * (W + 0.3), color: `#${c.getHexString()}`, ry: r() > 0.5 ? Math.PI : 0 });
        }
      }
    const grp = new THREE.Group();
    grp.position.set(b.x, 0, b.z);
    const pick = new THREE.Mesh(new THREE.BoxGeometry(20.5, 9, 14.5).translate(0, 4.5, 0), new THREE.MeshBasicMaterial({ visible: false }));
    pick.userData.block = b.id;
    grp.add(instancedStacks(items, L20), pick);
    grp.userData = { lift: 0, target: 0, pick, moves: true };
    blocks[b.id] = grp;
    g.add(grp);
  }
  // the rest of the yard, mixed freight
  const other = [];
  const block = (x0, z0, cols, rows) => {
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const tiers = 1 + Math.floor(r() * 4);
        for (let t = 0; t < tiers; t++)
          other.push({ x: x0 + i * (L40 + 0.4), y: t * (H + 0.02), z: z0 + (j - 2) * (W + 0.3), color: MIX[Math.floor(r() * MIX.length)], ry: r() > 0.5 ? Math.PI : 0 });
      }
  };
  for (const z0 of [46, 68, 92]) {
    block(9, z0, 3, 5);
    block(-116, z0, 3, 5);
    block(-156, z0, 2, 5);
  }
  for (const x0 of [-72, -46, -20]) block(x0, 92, 2, 4);
  g.add(instancedStacks(other, L40));
  g.userData.blocks = blocks;
  return g;
}

/* ---------------------------------------------------------------- horizon */

const silhouette = (color, mixAmt) =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...air, uC: { value: new THREE.Color(color) }, uM: { value: mixAmt } },
    vertexShader: "varying vec3 vP; varying vec2 vU; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }",
    fragmentShader: `varying vec3 vP; varying vec2 vU; uniform vec3 uC; uniform float uM; ${AIR_PARS} ${NOISE}
      void main(){ vec3 V=normalize(vP-cameraPosition); float s=pow(max(dot(V,uSunDir),0.),6.);
        vec3 haze = mix(uFogColor,uSunFog,s*.75);
        float t = n3(vec3(vP.xy*.05,1.))*.12;
        gl_FragColor = vec4(mix(uC*(1.-.6*uNight), haze, clamp(uM + (1.-vU.y)*.16 - t*.3,0.,1.)),1.); }`,
  });

function ridgeGeo(pts, base) {
  const pos = [];
  const uv = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    pos.push(x0, base, 0, x1, base, 0, x1, y1, 0, x0, base, 0, x1, y1, 0, x0, y0, 0);
    uv.push(0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

function pirogueGeo() {
  const P = [];
  const N = 14;
  const s = (u) => {
    const t = u * 2 - 1;
    return { x: t * 4.6, w: 0.62 * (1 - Math.pow(Math.abs(t), 2.6)), y: 0.55 + Math.pow(Math.abs(t), 3) * 0.7 };
  };
  for (let i = 0; i < N; i++) {
    const a = s(i / N);
    const b = s((i + 1) / N);
    for (const k of [-1, 1]) P.push(a.x, -0.1, 0, b.x, -0.1, 0, b.x, b.y, k * b.w, a.x, -0.1, 0, b.x, b.y, k * b.w, a.x, a.y, k * a.w);
    const [ay, by, aw, bw] = [a.y * 0.55, b.y * 0.55, a.w * 0.8, b.w * 0.8];
    P.push(a.x, ay, -aw, b.x, by, -bw, b.x, by, bw, a.x, ay, -aw, b.x, by, bw, a.x, ay, aw);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  return g;
}

export function makeHorizon() {
  const g = new THREE.Group();
  const r = rng(9);
  // Mount Cameroon: one broad volcanic shoulder, visible from Douala on clear mornings
  const mt = [];
  for (let i = 0; i <= 80; i++) {
    const u = i / 80;
    const peak = Math.pow(Math.max(0, 1 - Math.abs((u - 0.46) * 2.3) * 0.92), 1.35);
    mt.push([(u - 0.5) * 1500, peak * 205 + Math.sin(i * 1.7) * 2 * peak + r() * 2.4]);
  }
  const mount = new THREE.Mesh(ridgeGeo(mt, -4), silhouette("#4d6a78", 0.66));
  mount.position.set(-520, 0, -1120);
  mount.rotation.y = 0.35;
  g.add(mount);
  // mangrove banks across the river
  for (const [z, hgt, mixAmt, x, seed] of [[-520, 17, 0.64, 160, 5], [-430, 11, 0.52, -100, 3]]) {
    const q = rng(seed);
    const pts = [];
    let h = 0.6;
    for (let i = 0; i <= 260; i++) {
      h = Math.min(1, Math.max(0.3, h + (q() - 0.5) * 0.35));
      pts.push([(i / 260 - 0.5) * 1900, hgt * h]);
    }
    const m = new THREE.Mesh(ridgeGeo(pts, -4), silhouette("#33483d", mixAmt));
    m.position.set(x, 0, z);
    g.add(m);
  }
  // the city behind the yard
  const q = rng(77);
  const city = [];
  for (let i = 0; i < 90; i++) {
    const h = 8 + Math.pow(q(), 3) * 46;
    city.push(new THREE.BoxGeometry(8 + q() * 16, h, 10).translate((i / 90 - 0.5) * 900 + q() * 8, h / 2, q() * 60));
  }
  const cityM = new THREE.Mesh(mergeGeometries(city), silhouette("#56646a", 0.6));
  cityM.position.set(-80, 0, 330);
  const land = new THREE.Mesh(new THREE.PlaneGeometry(1400, 500).rotateX(-Math.PI / 2), plain({ color: "#6f6a5d" }));
  land.position.set(QUAY_END - 701, -0.12, 430);
  g.add(cityM, land);

  const hull = pirogueGeo();
  const fisher = merge([
    tint(new THREE.CapsuleGeometry(0.2, 0.75, 3, 8).translate(1.4, 1.35, 0), 0.5),
    tint(new THREE.SphereGeometry(0.15, 8, 6).translate(1.4, 2.08, 0), 0.2),
    beam([1.6, 0.2, 0.5], [1.2, 3.1, 0.1], 0.05, 0.7),
  ]);
  const fisherMat = plain({ color: "#b9a58a", vertexColors: true });
  g.userData.boats = [[91, -41, 0.5, "#2d6f78"], [62, -74, 0.2, "#a8752a"], [-104, -62, -0.3, "#7a2f25"], [30, -120, 0.1, "#3a5a4a"]].map(([x, z, ry, c]) => {
    const b = new THREE.Group();
    b.add(mesh(hull, plain({ color: c, side: THREE.DoubleSide }), false, false), mesh(fisher, fisherMat, false, false));
    b.position.set(x, WATER_Y, z);
    b.rotation.y = ry;
    b.userData.moves = true;
    g.add(b);
    return b;
  });
  return g;
}
