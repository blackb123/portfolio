import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { clamp, damp, easeInOut, lerp, ramp, smooth, Track } from "./conductor";
import glyphs from "./glyphs.json";
import { CURSOR, layout, SCREENS, TILES } from "./layout";
import bake from "./physics.json";
import { CUE, CUT, CUTS, FAULT, FIX, LENGTH } from "./script";
import { FACE, turn } from "./places";
import source from "./HelloWorld.js?raw"; // the wall of code is this file

const PAPER = new THREE.Color("#f2f2ef");
const RED = "#ff3d12";
const V = new THREE.Vector3();
const Q = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const M = new THREE.Matrix4();
const ONE = new THREE.Vector3(1, 1, 1);

const tick = () => new Promise((r) => setTimeout(r, 0));

/* ---------------------------------------------------------------- letters */

function shapeOf(d, k, ox, oy) {
  const path = new THREE.ShapePath();
  const f = (c) => c.slice(1).map((v, i) => v * k - (i % 2 ? oy : ox));
  for (const c of d) {
    const p = f(c);
    if (c[0] === "M") path.moveTo(...p);
    else if (c[0] === "L") path.lineTo(...p);
    else if (c[0] === "Q") path.quadraticCurveTo(...p);
    else if (c[0] === "C") path.bezierCurveTo(...p);
  }
  return path.toShapes(false);
}
const solid = (shapes, depth, bevel = 0.018) =>
  new THREE.ExtrudeGeometry(shapes, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -depth / 2 + bevel);

/** Random points inside a letter's outline, for the characters to land on. */
function sampler(letter) {
  const c = document.createElement("canvas").getContext("2d");
  const p = new Path2D();
  for (const [op, ...a] of letter.d) {
    if (op === "M") p.moveTo(...a);
    else if (op === "L") p.lineTo(...a);
    else if (op === "Q") p.quadraticCurveTo(...a);
    else if (op === "C") p.bezierCurveTo(...a);
    else p.closePath();
  }
  return () => {
    for (;;) {
      const x = Math.random() * 1.4 - 0.1;
      const y = Math.random() * 1.1 - 0.05;
      if (c.isPointInPath(p, x, y)) return [x * letter.size - letter.cx, y * letter.size - letter.cy];
    }
  };
}

/* ---------------------------------------------------------------- characters */

function atlas() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 384;
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.font = '700 50px "JetBrains Mono", monospace';
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let i = 0; i < 96; i++) g.fillText(String.fromCharCode(32 + i), (i % 16) * 64 + 32, Math.floor(i / 16) * 64 + 34);
  const t = new THREE.CanvasTexture(c);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

async function pixels(url, w, h) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0, w, h);
  return g.getImageData(0, 0, w, h).data;
}

const FACE_Y = FACE.y;

/**
 * Reads the portrait twice: once coarse, for the characters, and once fine, for the small
 * pixels under them. The pixels carry the likeness, the characters carry the idea.
 */
async function readFace(cols, H) {
  const rows = Math.round(cols / 1.4286);
  const [a, z] = await Promise.all([pixels("/world/portrait-s.webp", cols, rows), pixels("/world/portrait-depth.webp", cols, rows)]);
  const cell = H / rows;
  const R = Math.round(cols / 18);
  // sums over any rectangle in four reads, so the local average costs the same at every size
  const W = cols + 1;
  const sum = new Float64Array(W * (rows + 1));
  const num = new Float64Array(W * (rows + 1));
  const grey = (i, j) => (a[(j * cols + i) * 4 + 3] < 215 ? -1 : a[(j * cols + i) * 4 + 1] / 255);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const v = grey(i, j);
      const k = (j + 1) * W + i + 1;
      sum[k] = Math.max(v, 0) + sum[k - 1] + sum[k - W] - sum[k - W - 1];
      num[k] = (v >= 0) + num[k - 1] + num[k - W] - num[k - W - 1];
    }
  const local = (i, j) => {
    const [x0, x1, y0, y1] = [Math.max(0, i - R), Math.min(cols, i + R + 1), Math.max(0, j - R) * W, Math.min(rows, j + R + 1) * W];
    const box = (t) => t[y1 + x1] - t[y1 + x0] - t[y0 + x1] + t[y0 + x0];
    return box(sum) / box(num);
  };
  const at = [];
  const lum = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const v = grey(i, j);
      if (v < 0) continue;
      at.push((i - cols * 0.468) * cell, FACE_Y + (rows / 2 - j) * cell, (z[(j * cols + i) * 4] / 255 - 0.6) * 1.5);
      // open the shadows, then sharpen against the surroundings
      lum.push(clamp(Math.pow(v, 0.86) + (v - local(i, j)) * 0.5));
    }
  return { at, lum, cell };
}

async function makeCharacters(letters, start, cols) {
  const [coarse, fine] = await Promise.all([readFace(cols, 6.4), readFace(Math.round(cols * 1.9), 6.4)]);
  const { at: face, lum } = coarse;
  const n = lum.length;

  // the wall: this file, set in columns
  const wall = [];
  const char = [];
  const code = source.split("\n").filter((l) => l.trim());
  const [cw, lh, wide, columns] = [0.098, 0.2, 68, 4];
  let line = 0;
  const perColumn = Math.ceil(n / 33 / columns);
  while (char.length < n) {
    const text = code[line % code.length].slice(0, wide - 2);
    const col = Math.floor(line / perColumn);
    const row = line % perColumn;
    for (let i = 0; i < text.length && char.length < n; i++) {
      const ch = text.charCodeAt(i) - 32;
      if (ch <= 0 || ch > 95) continue;
      char.push(ch);
      wall.push((i + (col - columns / 2) * wide) * cw + 0.2, FACE_Y + (perColumn / 2 - row) * lh, 0);
    }
    line++;
  }

  // the name, hanging where the solid letters will appear
  const text = [];
  const pick = letters.map(sampler);
  for (let i = 0; i < n; i++) {
    const b = i % letters.length;
    const [x, y] = pick[b]();
    V.set(x, y, (Math.random() < 0.7 ? 0.5 : Math.random() - 0.5) * letters[b].depth).applyQuaternion(Q.fromArray(start[b], 3));
    text.push(V.x + start[b][0], V.y + start[b][1], V.z + start[b][2]);
  }

  // shuffled, so a line of code does not become a line of the face
  const order = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  // pixels first, so the characters are drawn over them
  const f = fine.lum.length;
  const total = f + n;
  const g = new THREE.BufferGeometry();
  const make = (name, get) => {
    const out = new Float32Array(total * 3);
    for (let i = 0; i < total; i++) {
      const [src, k] = get(i);
      out[i * 3] = src[k * 3];
      out[i * 3 + 1] = src[k * 3 + 1];
      out[i * 3 + 2] = src[k * 3 + 2];
    }
    g.setAttribute(name, new THREE.BufferAttribute(out, 3));
    return out;
  };
  // each pixel leaves from, and returns to, the place of a character
  make("position", (i) => (i < f ? [wall, (i * 7919) % n] : [wall, i - f]));
  make("aFace", (i) => (i < f ? [fine.at, i] : [face, order[i - f]]));
  make("aText", (i) => (i < f ? [text, order[(i * 7919) % n]] : [text, order[i - f]]));
  const idea = make("aIdea", () => [[0, 0, 0], 0]);
  const next = make("aNext", () => [[0, 0, 0], 0]);
  const info = make("aInfo", () => [[0, 0, 0], 0]);
  for (let i = 0; i < total; i++) {
    info[i * 3] = i < f ? 200 : char[i - f]; // 200 marks a pixel
    info[i * 3 + 1] = i < f ? fine.lum[i] : lum[order[i - f]];
    info[i * 3 + 2] = Math.random();
  }
  const uniforms = {
    tAtlas: { value: atlas() },
    uWall: { value: 0 },
    uFace: { value: 0 },
    uText: { value: 0 },
    uLate: { value: 0 },
    uNext: { value: 0 },
    uInk: { value: 1 },
    uFade: { value: 1 },
    uTime: { value: 0 },
    uPx: { value: 1 },
    uCell: { value: new THREE.Vector2(coarse.cell, fine.cell) },
    uPointer: { value: new THREE.Vector3(99, 99, 0) },
  };
  const m = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    vertexShader: /* glsl */ `
      attribute vec3 aFace, aText, aIdea, aNext, aInfo;
      uniform float uWall, uFace, uText, uLate, uNext, uInk, uTime, uPx; uniform vec2 uCell; uniform vec3 uPointer;
      varying float vA; varying float vG; varying float vL;
      float ez(float t){ return t*t*(3.-2.*t); }
      void main(){
        float s = aInfo.z, px = step(150., aInfo.x), cell = mix(uCell.x, uCell.y, px);
        float a = ez(clamp(uFace*1.6-s*.6,0.,1.)), b = ez(clamp(uText*1.6-s*.6,0.,1.));
        // lines of code arrive from the top of the file down, each from a little behind
        float in_ = clamp(uWall*2.4 - (position.x*.03+.4) - (4.-position.y)*.11 - s*.12, 0., 1.);
        vec3 p = position; p.z -= (1.-ez(in_))*5.;
        vec3 arc = vec3(sin(s*40.), cos(s*57.), .6+s*1.6);
        p = mix(p, aFace, a) + arc*sin(a*3.1416)*(.7+s*1.4);
        float e = ez(clamp(uNext*1.5-s*.5,0.,1.));
        vec3 word = mix(aText, mix(aIdea,aNext,e) + arc*sin(e*3.1416)*.25, uLate);
        p = mix(p, word, b) + arc*sin(b*3.1416)*(.5+s*1.1);
        p += cell*mix(.22,.05,px)*vec3(sin(uTime*.9+s*60.), cos(uTime*.8+s*90.), 0.)*a;
        vec2 d = p.xy-uPointer.xy; float near = exp(-dot(d,d)*1.6)*a*(1.-b)*uPointer.z;
        p.xy += normalize(d+1e-4)*near*.35; p.z += near*1.3;
        vec4 mv = modelViewMatrix*vec4(p,1.);
        gl_Position = projectionMatrix*mv;
        float L = aInfo.y;
        float size = mix(.19, cell*mix(1.4,1.12,px), a);
        gl_PointSize = mix(size,mix(.12,mix(.06,.036,px)*uInk,uLate),b)*uPx/-mv.z;
        vA = mix(mix(in_*.5, .03+.97*L, a), .95, b);
        vL = mix(.012+.78*L, 1., b);
        vA = mix(vA, smoothstep(.55,1.,a)*mix(1.-smoothstep(0.,.35,b), 1., uLate), px);
        vG = aInfo.x;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tAtlas; uniform float uFade; varying float vA; varying float vG; varying float vL;
      void main(){
        if(vA<.004) discard;
        if(vG>150.){ gl_FragColor = vec4(vec3(.96,.955,.93)*vL, vA*uFade); return; }
        vec2 c = vec2(mod(vG,16.), floor(vG/16.));
        vec2 uv = (c+gl_PointCoord)/vec2(16.,6.);
        float k = texture2D(tAtlas, vec2(uv.x,1.-uv.y)).a;
        gl_FragColor = vec4(vec3(.96,.955,.93), k*min(vA,1.)*uFade);
        if(gl_FragColor.a<.01) discard;
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(g, m);
  points.frustumCulled = false;
  points.renderOrder = 5;
  /** New words for the last scene: the characters leave the old ones and settle on these. */
  const write = (spots) => {
    const e = uniforms.uNext.value > 0.5;
    if (e) idea.set(next);
    for (let i = 0; i < total; i++) {
      const q = spots[Math.floor(Math.random() * spots.length)];
      next[i * 3] = q[0] + (Math.random() - 0.5) * 0.02;
      next[i * 3 + 1] = q[1] + (Math.random() - 0.5) * 0.02;
      next[i * 3 + 2] = (Math.random() - 0.5) * 0.35;
    }
    g.attributes.aIdea.needsUpdate = g.attributes.aNext.needsUpdate = true;
    uniforms.uNext.value = 0;
  };
  return { points, uniforms, write };
}

/* ---------------------------------------------------------------- the room */

const ROOM = /* glsl */ `
  varying vec3 vW; uniform float uR; uniform vec3 uPaper, uC;
  void main(){
    vec3 w = vW-uC;
    float d = distance(w, vec3(0.,0.,2.));
    float lit = smoothstep(uR, uR-3.-uR*.12, d);
    float floorish = smoothstep(.5,0.,w.y);
    vec3 c = uPaper*(1.-.075*smoothstep(9.,46.,length(w.xz))*(1.-smoothstep(0.,40.,w.y)));
    gl_FragColor = vec4(c*lit + vec3(.0032,.0034,.0038), 1.);
    #include <colorspace_fragment>
  }`;
const ROOM_V = "varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }";

/* ---------------------------------------------------------------- */

export class HelloWorld {
  constructor(canvas, { calm }) {
    this.calm = calm;
    this.s = 0;
    this.time = 0;
    this.play = { light: 0, drop: 0, crash: 0, heal: 0 };
    this.dark = true;
    this.pointer = new THREE.Vector2();
    this.pointerS = new THREE.Vector2();
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
    this.renderer = r;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    r.setClearColor("#0a0b0c");
    const coarse = matchMedia("(pointer: coarse)").matches;
    this.maxDpr = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 1.75);
    // graphics built into the processor start lighter; the loop below adjusts from there
    const gl = r.getContext();
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const shared = /intel|vega|radeon\(tm\) graphics|mali|adreno|swiftshader/i.test(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "");
    this.shared = shared;
    this.samples = shared ? 2 : 4;
    this.dpr = Math.min(this.maxDpr, shared ? 1 : 1.25);
    this.coarse = coarse;
  }

  /** The later scenes. They load while the first ones play, so the page opens as fast as before. */
  async loadMore() {
    const [game, tour, dive, keys, lens] = await Promise.all([import("./scenes/game"), import("./scenes/tour"), import("./scenes/dive"), import("./scenes/keys"), import("./scenes/lens")]);
    const kit = { red: this.red, renderer: this.renderer };
    const made = {};
    const add = async (name, scene) => {
      if (this.dead) return;
      made[name] = scene;
      this.scene.add(scene.group);
      await this.renderer.compileAsync(scene.group, this.camera, this.scene);
      scene.group.visible = false;
      await tick();
    };
    await add("game", game.makeGame(kit));
    await add("tour", await tour.makeTour(kit));
    await add("dive", dive.makeDive(kit));
    await add("keys", await keys.makeKeys());
    if (this.dead) return;
    await add("lens", lens.makeLens(this.takePicture()));
    if (this.dead) return;
    this.more = made;
    this.say(this.words ?? "");
  }

  /** The finished room, once, as a picture: what the glasses will reflect. */
  takePicture() {
    const { play, s } = this;
    this.play = { light: 1, drop: 3, crash: 4.9, heal: 1 };
    this.place(19.6, 0);
    const c = new THREE.PerspectiveCamera(35, 1.6, 0.1, 160);
    c.position.set(3.4, 4.4, 23);
    c.lookAt(3.4, 4.4, -2);
    const rt = (this.picture = new THREE.WebGLRenderTarget(1280, 800, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
    this.renderer.setRenderTarget(rt);
    this.renderer.render(this.scene, c);
    this.renderer.setRenderTarget(null);
    this.play = play;
    this.dirty = "";
    this.place(s, 0);
    return rt.texture;
  }

  /** What the visitor types, as a shape for the characters. */
  say(text) {
    this.words = text;
    if (!this.chars || !this.w) return;
    const tall = this.w / this.h < 0.85;
    const [w, h] = tall ? [5, 3.6] : [10.5, 3];
    const c = (this.pad ??= document.createElement("canvas"));
    const px = 90;
    c.width = w * px;
    c.height = h * px;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    const words = (text.trim() || "▮").split(/\s+/);
    let size = h * px * 0.8;
    let lines;
    for (; size > 18; size *= 0.93) {
      g.font = `800 ${size}px "Archivo", sans-serif`;
      lines = [""];
      for (const word of words) {
        const t = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
        if (lines.at(-1) && g.measureText(t).width > c.width * 0.96) lines.push(word);
        else lines[lines.length - 1] = t;
      }
      if (lines.length * size * 1.0 <= c.height && lines.every((l) => g.measureText(l).width <= c.width * 0.96)) break;
    }
    lines.forEach((l, i) => g.fillText(l, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * size));
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const spots = [];
    const y0 = tall ? 6.3 : 5.2;
    for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4 + 3] > 130) spots.push([(x - c.width / 2) / px, y0 + (c.height / 2 - y) / px]);
    this.chars.uniforms.uInk.value = clamp(size / px / 1.6, 0.35, 1); // small words need a finer pen
    if (spots.length) this.chars.write(spots);
  }

  async load(onProgress = () => {}) {
    const [bin] = await Promise.all([
      fetch("/hello/physics.bin").then((r) => {
        if (!r.ok) throw new Error(`physics.bin ${r.status}`);
        return r.arrayBuffer();
      }),
      document.fonts.load('700 50px "JetBrains Mono"'),
    ]);
    if (this.dead) return;
    onProgress(0.3);

    const cut = bake.drop.frames * bake.drop.bodies * 7;
    this.tracks = { drop: { ...bake.drop, data: new Int16Array(bin, 0, cut) }, crash: { ...bake.crash, data: new Int16Array(bin, cut * 2) } };

    const scene = (this.scene = new THREE.Scene());
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 160);
    this.letters = layout(glyphs.display);
    const start = this.letters.map((_, i) => this.read("drop", 0, i));
    this.chars = await makeCharacters(this.letters, start, this.coarse ? 140 : 200);
    if (this.dead) return;
    scene.add(this.chars.points);
    onProgress(0.5);

    await tick();

    this.makeRoom();
    this.makeThings();
    this.makeFault();
    onProgress(0.65);
    await this.makeScreens((f) => onProgress(0.65 + f * 0.25));
    if (this.dead) return;
    this.makeOutput();
    this.resize();

    // compile everything now: one frame of each world, out of sight
    for (const [s, p] of [[4.6, { light: 1, drop: 0, crash: 0, heal: 0 }], [11, { light: 1, drop: 3, crash: 3, heal: 0 }], [0, { light: 0, drop: 0, crash: 0, heal: 0 }]]) {
      this.play = p;
      this.place(s, 0);
      this.draw();
      await tick();
      if (this.dead) return;
    }
    const later = this.loadMore().catch((e) => console.warn("later scenes unavailable", e));
    if (this.startAt > 12) await later; // reopened further down: wait for that part
    if (this.dead) return;
    onProgress(1);
    this.ready = true;
    this.start();
  }

  makeRoom() {
    const u = (this.room = { uR: { value: 0 }, uPaper: { value: PAPER }, uC: { value: new THREE.Vector3() } });
    const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: ROOM_V, fragmentShader: ROOM, side: THREE.DoubleSide, depthWrite: false });
    this.dome = new THREE.Group();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 20), mat);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(70, 48).rotateX(-Math.PI / 2), mat);
    sky.renderOrder = -3;
    floor.renderOrder = -2;
    this.shade = new THREE.Mesh(new THREE.PlaneGeometry(60, 44).rotateX(-Math.PI / 2).translate(0, 0.004, -2), new THREE.ShadowMaterial({ opacity: 0 }));
    this.shade.receiveShadow = true;
    this.shade.renderOrder = -1;
    this.dome.add(sky, floor, this.shade);
    this.scene.add(this.dome);

    const key = (this.key = new THREE.DirectionalLight("#fff", 0));
    key.position.set(-7, 15, 11);
    key.castShadow = true;
    key.shadow.mapSize.setScalar(2048);
    key.shadow.radius = 5;
    key.shadow.normalBias = 0.03;
    Object.assign(key.shadow.camera, { left: -17, right: 17, top: 14, bottom: -12, near: 1, far: 50 });
    this.under = new THREE.PointLight(RED, 0, 0, 1.4);
    this.under.position.set(0, -3, 3);
    this.rim = new THREE.DirectionalLight("#dfe7ff", 0);
    this.rim.position.set(6, 8, -12);
    this.scene.add(key, key.target, this.under, this.rim);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.env = pm.fromScene(new RoomEnvironment(), 0.03).texture;
    pm.dispose();
  }

  makeThings() {
    this.ink = this.shared
      ? new THREE.MeshStandardMaterial({ color: "#101112", roughness: 0.3 })
      : new THREE.MeshPhysicalMaterial({ color: "#101112", roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.25 });
    this.wire = new THREE.MeshBasicMaterial({ color: "#e9e7e2", wireframe: true });
    const cache = {};
    const shadow = (m) => ((m.castShadow = m.receiveShadow = true), m);
    this.solids = this.letters.map((l) => {
      const geo = (cache[l.ch] ??= solid(shapeOf(l.d, l.size, l.cx, l.cy), l.depth));
      return shadow(new THREE.Mesh(geo, this.ink));
    });
    this.red = new THREE.MeshStandardMaterial({ color: RED, roughness: 0.5, emissive: RED, emissiveIntensity: 0.15 });
    this.cursor = shadow(new THREE.Mesh(new THREE.BoxGeometry(CURSOR.w, CURSOR.h, CURSOR.d), this.red));
    this.solids.push(this.cursor);
    this.scene.add(...this.solids);

    this.tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(TILES.size - 0.02, TILES.h, TILES.size - 0.02), new THREE.MeshLambertMaterial({ color: "#d6d5d0" }), TILES.nx * TILES.nz);
    this.tiles.receiveShadow = this.tiles.castShadow = true;
    this.tiles.frustumCulled = false;
    this.tiles.visible = false;
    this.scene.add(this.tiles);
  }

  /** The line with the mistake in it, as solid letters. The minus sign is the only red thing. */
  makeFault() {
    const g = (this.fault = new THREE.Group());
    this.faultInk = new THREE.MeshStandardMaterial({ color: "#efede8", roughness: 0.6, emissive: "#efede8", emissiveIntensity: 0.25, transparent: true });
    this.faultRed = new THREE.MeshBasicMaterial({ color: RED, transparent: true });
    const text = "gravity = -9.8";
    const adv = glyphs.mono.g.w;
    const k = 1.05;
    let minus;
    [...text].forEach((ch, i) => {
      if (ch === " ") return;
      const geo = solid(shapeOf(glyphs.mono[ch].d, k, 0, 0), 0.22, 0.012);
      const m = new THREE.Mesh(geo, ch === "-" ? this.faultRed : this.faultInk);
      m.position.x = i * adv * k;
      if (ch === "-") minus = m;
      g.add(m);
    });
    this.minus = minus;
    // centred on the minus sign, so the camera can go straight to it
    g.position.set(FAULT.x + 1.35 - minus.position.x - (adv * k) / 2, FAULT.y - k / 2, FAULT.z);
    g.visible = false;
    this.scene.add(g);
  }

  async makeScreens(progress) {
    const loader = new THREE.TextureLoader();
    let done = 0;
    this.glitch = { value: 0 };
    this.clock = { value: 0 };
    this.screens = await Promise.all(
      SCREENS.map(async (s, i) => {
        const map = await loader.loadAsync(`/shots/${s.slug}-s.webp`);
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 4;
        progress(++done / SCREENS.length);
        const g = new THREE.Group();
        const slab = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), new THREE.MeshStandardMaterial({ color: "#17191a", roughness: 0.5 }));
        slab.castShadow = true;
        const face = new THREE.Mesh(
          new THREE.PlaneGeometry(s.w - 0.1, s.h - 0.1),
          new THREE.ShaderMaterial({
            uniforms: { map: { value: map }, uG: this.glitch, uT: this.clock, uS: { value: i * 3.7 } },
            vertexShader: "varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
            // broken pictures: blocks slide out of place, the colour drains, some blocks go missing
            fragmentShader: /* glsl */ `
              uniform sampler2D map; uniform float uG,uT,uS; varying vec2 vU;
              float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5); }
              void main(){
                vec2 b = floor(vU*vec2(9.,14.)); float t = floor(uT*1.5+uS);
                float r = h(b+t+uS), r2 = h(vec2(b.y,t+uS));
                vec2 uv = vU + uG*vec2((r2-.5)*.3*step(.55,r2), (r-.5)*.12*step(.75,r));
                vec3 c = vec3(texture2D(map,uv+vec2(.012*uG,0.)).r, texture2D(map,uv).g, texture2D(map,uv-vec2(.012*uG,0.)).b);
                float l = dot(c,vec3(.3,.6,.1));
                c = mix(c, vec3(l)*.75, uG*.92);
                c = mix(c, vec3(.012), uG*step(.86,r));
                gl_FragColor = vec4(c,1.);
                #include <colorspace_fragment>
              }`,
          }),
        );
        face.position.z = s.d / 2 + 0.006;
        g.add(slab, face);
        this.scene.add(g);
        this.renderer.initTexture(map);
        return g;
      }),
    );
  }

  /** Last pass: grain always, tearing only while things break. */
  makeOutput() {
    this.out = {
      scene: new THREE.Scene(),
      camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
      u: { t: { value: null }, uG: { value: 0 }, uPix: { value: new THREE.Vector3() }, uRed: { value: 0 }, uT: this.clock, uN: { value: 0 } },
    };
    this.out.scene.add(
      new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          uniforms: this.out.u,
          depthTest: false,
          vertexShader: "varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }",
          fragmentShader: /* glsl */ `
            uniform sampler2D t; uniform float uG,uT,uN,uRed; uniform vec3 uPix; varying vec2 vU;
            float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5); }
            void main(){
              float k = floor(uT*7.);
              float band = h(vec2(floor(vU.y*11.+k*.37), k)), fine = h(vec2(floor(vU.y*64.), k+3.));
              float dx = uG*((band-.5)*.22*step(.6,band) + (fine-.5)*.05*step(.7,fine));
              vec2 uv = vec2(fract(vU.x+dx), vU.y);
              if(uPix.y>0.) uv = (floor(uv*uPix.xy)+.5)/uPix.xy;
              vec3 c = vec3(texture2D(t,uv+vec2(.012*uG,0.)).r, texture2D(t,uv).g, texture2D(t,uv-vec2(.012*uG,0.)).b);
              if(uPix.z>0.){ // a small palette: a few greys, and the red
                float l = max(c.g,c.b), red = step(.25,c.r-l);
                c = mix(vec3(floor(l*uPix.z+.5)/uPix.z), vec3(1.,.09,.02), red);
              }
              vec2 q = abs(vU-.5)*2.;
              c = mix(c, vec3(1.,.047,.006), step(max(q.x,q.y),uRed));
              c += (h(gl_FragCoord.xy+uN)-.5)*.012;
              gl_FragColor = vec4(c,1.);
            }`,
        }),
      ),
    );
  }

  /* -------------------------------------------------------------- time */

  /** One body of a baked event at time t: [x,y,z, qx,qy,qz,qw]. */
  read(name, t, i, out = []) {
    const { data, frames, bodies } = this.tracks[name];
    const f = clamp(t * bake.fps, 0, frames - 1.001);
    const a = (Math.floor(f) * bodies + i) * 7;
    const b = a + bodies * 7;
    const m = f % 1;
    for (let k = 0; k < 7; k++) out[k] = lerp(data[a + k], data[b + k], m) / (k < 3 ? 1000 : 32000);
    return out;
  }
  /** Clears a tunnel through the debris, so the camera can fly to the faulty line. */
  part(r, reach) {
    if (!this.tunnel) return r;
    const dx = r[0] + 1.6;
    const dy = r[1] - FAULT.y;
    const d = Math.hypot(dx, dy) || 1;
    const push = Math.max(0, reach - d) * this.tunnel;
    r[0] += (dx / d) * push;
    r[1] += (dy / d) * push;
    return r;
  }
  put(o, r) {
    o.position.set(r[0], r[1], r[2]);
    o.quaternion.set(r[3], r[4], r[5], r[6]).normalize();
  }

  /** Scroll says how far each event may go; the event itself runs at its own natural speed. */
  advance(s, dt, jumped = false) {
    const p = this.play;
    const goal = {
      light: s > CUE.light ? 1 : 0,
      drop: s > CUE.drop ? 3 : 0,
      crash: s > CUE.crash ? 1.5 + 3.4 * ramp(s, CUE.crash + 0.3, 12) : 0,
      heal: s > CUE.heal ? 1 : 0,
    };
    const speed = { light: 0.75, drop: 1, crash: 1.1, heal: 0.75 };
    for (const n in goal) {
      if (this.calm || jumped || s > CUE.done || (n === "crash" && s > 14)) p[n] = goal[n];
      else if (goal[n] > p[n]) p[n] = Math.min(goal[n], p[n] + dt * speed[n]);
      else p[n] = Math.max(goal[n], p[n] - dt * speed[n] * 3.2);
    }
    // never let a fast scroller see events out of order
    if (p.crash > 0) p.light = 1;
    if (p.crash > 0) p.drop = 3;
    if (p.drop > 0) p.light = Math.max(p.light, 0.6);
  }

  mood(key, env, under = 0, rim = 0) {
    this.key.intensity = key;
    this.scene.environmentIntensity = env;
    this.under.intensity = under;
    this.rim.intensity = rim;
  }
  /** The lit room and its shadows follow the story to wherever it goes. */
  center(x, y = 0, z = 0) {
    this.room.uC.value.set(x, y, z);
    this.dome.position.set(x, y, z);
    this.key.target.position.set(x, y, z);
    this.key.position.set(x - 7, y + 15, z + 11);
  }

  place(s, dt) {
    const p = this.play;
    const c = this.chars.uniforms;
    const inRoom = s < CUT.game || !this.more;
    const late = s >= CUT.lens && !!this.more;
    let burst = 0;
    let pix = [0, 0];
    let red = 0;

    // the characters open the story, and come back to close it
    c.uTime.value = this.time;
    c.uLate.value = late ? 1 : 0;
    c.uWall.value = late ? 1.5 : ramp(s, 0.6, 1.5) * 1.5;
    c.uFace.value = late ? 1 : ramp(s, 1.25, 2.05);
    c.uText.value = late ? ramp(s, 47.85, 48.6) : ramp(s, 2.85, 3.5);
    c.uFade.value = late ? 1 : 1 - ramp(p.light, 0.12, 0.45);
    this.chars.points.visible = late || (inRoom && c.uFade.value > 0 && p.crash === 0);

    this.glitch.value = 0;
    if (inRoom) burst = this.placeRoom(s);
    else {
      for (const o of [...this.solids, ...this.screens, this.tiles, this.fault, this.dome]) o.visible = false;
    }
    let shadows = inRoom ? `${p.drop}|${p.crash}|${p.heal > 0}|${s > 14 ? s.toFixed(3) : p.crash > 0 ? 0 : clamp(s, 6.8, 7.9)}|${p.light > 0}` : "";

    const m = this.more;
    if (m) {
      const on = (scene, a, b) => (scene.group.visible = s >= a && s < b);
      if (on(m.game, CUT.game, 27.45)) {
        const g = m.game.update(s);
        this.dome.visible = g.light > 0;
        this.room.uR.value = g.light <= 0 ? -1 : 1 + g.light * g.light * 92;
        this.shade.material.opacity = 0.2 * g.light;
        this.center(g.x);
        this.mood(lerp(2.6, 2.3, g.light), lerp(0.25, 0.42, g.light), 0, 0.6 * g.colour * (1 - g.light));
        this.dark = g.light < 0.3;
        // each year has a sharper picture and more shades to paint with
        const step = clamp(Math.round(g.level), 0, 5);
        pix = [[78, 2], [120, 4], [190, 7], [330, 14], [0, 0], [0, 0]][step];
        shadows = g.level > 1.5 ? `g${s.toFixed(3)}` : "g";
      }
      if (on(m.tour, CUT.tour, 36.95)) {
        m.tour.update(s);
        this.dark = s > CUT.dive - 0.1;
        this.dome.visible = s < CUT.dive;
        if (!m.game.group.visible) {
          this.room.uR.value = 200;
          this.shade.material.opacity = 0;
          this.center(turn.at(turn.last)[0]);
          this.mood(2.2, 0.42);
        }
        shadows ||= "t";
      }
      if (on(m.dive, CUT.dive - 0.2, 39.6)) {
        m.dive.update(s, this.time, this.camera.position);
        this.dark = s > CUT.dive - 0.1;
        shadows ||= "d";
      }
      if (on(m.keys, 38.2, CUT.lens)) {
        m.keys.update(s, this.time, dt);
        this.mood(lerp(1.3, 2.6, ramp(s, 39.6, 40.1)), 0.5, 0, 0.8);
        this.center(turn.keys[0], turn.keys[1], turn.keys[2]);
        this.dark = true;
        shadows = "k";
      }
      if (on(m.lens, CUT.lens, LENGTH + 2)) {
        this.dark = true;
        m.lens.uniforms.uFade.value = 1 - ramp(s, 47.75, 48.05);
        m.lens.uniforms.uShine.value = ramp(s, 45.6, 46.5);
      }
      // the room breaks into big pixels, and the red key becomes the cut to the last scene
      if (inRoom && s > 20.35) pix = [Math.round(lerp(420, 78, Math.sqrt(ramp(s, 20.35, 20.7)))), Math.round(lerp(24, 2, ramp(s, 20.5, 20.75)))];
      red = s < CUT.lens ? ramp(s, 44.45, 44.6) : 1 - smooth(ramp(s, CUT.lens + 0.03, 45.25));
    }

    if (this.out) {
      const u = this.out.u;
      u.uG.value = burst + (inRoom && p.crash > 0 && s < 15.6 && !this.calm && this.time % 3.1 < 0.14 ? 0.16 : 0);
      u.uPix.value.set((pix[0] * this.w) / this.h, pix[0], pix[1]);
      u.uRed.value = red;
    }
    this.shoot(s, dt, burst);
    if (this.dirty !== shadows) this.renderer.shadowMap.needsUpdate = true;
    this.dirty = shadows;
  }

  /** The white room: light, gravity, the crash, and the five steps that repair it. */
  placeRoom(s) {
    const p = this.play;
    const healed = p.heal > 0;
    const broken = p.crash > 0 && !healed;
    const back = (name) => 1 - smooth(ramp(s, ...FIX[name]));
    const dim = 1 - ramp(s, ...FIX.dim);

    const light = broken ? 0 : easeInOut(healed ? p.heal : p.light);
    this.dark = broken || (healed ? p.heal : p.light) < 0.3;
    this.center(0);
    this.room.uR.value = p.light <= 0 ? -1 : 1 + light * 92;
    this.dome.visible = !broken;
    this.shade.material.opacity = 0.2 * ramp(healed ? p.heal : p.light, 0.3, 0.8);
    this.tiles.visible = broken;
    const anger = back("tiles") * 0.55 + back("screens") * 0.45; // the red light leaves as things come home
    if (broken) this.mood(lerp(1.9, 1.1, anger) * dim, lerp(0.3, 0.16, anger) * dim, 46 * anger * smooth(ramp(p.crash, 0, 0.5)) * (1 - 0.45 * ramp(s, 10.6, 11.6) * (1 - ramp(s, 14.2, 15))), 1.6 * dim);
    else this.mood(2.4 * light, light * 0.42);
    this.ink.color.set(broken ? "#dddbd5" : "#101112");
    this.ink.roughness = broken ? 0.7 : 0.3;

    const r = (this.tmp ??= []);
    this.tunnel = broken ? smooth(ramp(s, 10.6, 11.4)) * (1 - smooth(ramp(s, 14.1, 14.9))) : 0;
    const time = p.crash * back("letters");
    this.solids.forEach((o, i) => {
      o.visible = p.light > 0.02 && (o !== this.cursor || p.drop > 0 || broken);
      this.put(o, broken ? this.part(this.read("crash", time, i, r), 5.5) : this.read("drop", p.drop, i, r));
      if (i === 2 || i === 6) o.material = broken && s < 17.1 ? this.wire : this.ink; // the ones that lost their material
    });
    const n = this.solids.length;
    this.screens.forEach((g, i) => {
      if (broken) {
        g.visible = true;
        this.put(g, this.part(this.read("crash", p.crash * back("screens"), n + i, r), 8));
        return;
      }
      const q = SCREENS[i];
      const k = healed ? 1 : ramp(s, 6.85 + i * 0.075, 7.2 + i * 0.075);
      g.visible = k > 0 && p.drop > 0.5;
      g.position.set(q.x, q.y + (1 - k * k) * 12, q.z);
      g.quaternion.setFromAxisAngle(V.set(0, 0, 1), (1 - k) * (i % 2 ? 0.12 : -0.12));
    });
    if (broken) {
      const t = p.crash * back("tiles");
      const key = `${t}|${this.tunnel}`;
      if (key !== this.tilesAt) {
        this.tilesAt = key;
        for (let i = 0; i < this.tiles.count; i++) {
          this.part(this.read("crash", t, n + this.screens.length + i, r), 5);
          this.tiles.setMatrixAt(i, M.compose(V.set(r[0], r[1], r[2]), Q2.set(r[3], r[4], r[5], r[6]).normalize(), ONE));
        }
        this.tiles.instanceMatrix.needsUpdate = true;
      }
    }
    // the faulty line, and the moment its minus sign is taken out
    const f = broken ? smooth(ramp(s, 10.7, 11.4)) * (1 - ramp(s, 14.2, 14.7)) : 0;
    this.fault.visible = f > 0;
    this.faultInk.opacity = f * (1 - 0.72 * ramp(s, 12, 12.6) * (1 - ramp(s, 13.95, 14.15)));
    const lit = this.calm || s < 12.1 || s > 13.8 || (this.time * 0.9) % 1 < 0.72;
    this.faultRed.opacity = f * (lit ? 1 : 0.35); // dims, never disappears: it is the point of the scene
    this.minus.scale.x = Math.max(0.001, 1 - smooth(ramp(s, ...FIX.minus)));

    this.glitch.value = broken ? back("screens") : 0;
    return broken && !this.calm ? Math.max(0, 1 - p.crash / 0.65) : 0;
  }

  shoot(s, dt, burst) {
    const c = this.camera;
    const k = this.cuts.findLast((t) => s >= t.from && (t.from === 0 || this.more)).track.sample(s);
    const p = this.pointerS;
    p.x = damp(p.x, this.pointer.x, 3.5, dt);
    p.y = damp(p.y, this.pointer.y, 3.5, dt);
    // each landing shakes the camera, by the speed it really hit the floor
    let jolt = burst * 0.35;
    if (!this.calm && this.play.crash === 0) for (const [t, a] of bake.hits) if (this.play.drop > t) jolt += a * 0.09 * Math.exp(-(this.play.drop - t) * 9);
    const wob = (n) => Math.sin(this.time * 47 + n * 2.1) * jolt;
    V.fromArray(k.look);
    // the closer the camera is to something, the less the pointer may move it
    const sway = this.calm ? 0 : clamp((Math.hypot(k.cam[0] - V.x, k.cam[1] - V.y, k.cam[2] - V.z) - 2) / 9);
    c.position.set(k.cam[0] + p.x * 0.9 * sway + wob(0), Math.max(0.35, k.cam[1] + p.y * 0.45 * sway + wob(1)), k.cam[2]);
    c.lookAt(V);
    c.rotateZ((k.roll * Math.PI) / 180 + wob(2) * 0.05);
    c.setViewOffset(this.w, this.h, -k.shift[0] * this.w, k.shift[1] * this.h, this.w, this.h);
    // where the pointer touches the face
    const u = this.chars.uniforms.uPointer.value;
    if (this.touching) {
      c.updateMatrixWorld();
      const q = new THREE.Vector3(this.pointer.x, this.pointer.y, 0.5).unproject(c).sub(c.position);
      const t = -c.position.z / q.z;
      u.set(damp(u.x > 90 ? c.position.x + q.x * t : u.x, c.position.x + q.x * t, 8, dt), damp(u.y > 90 ? c.position.y + q.y * t : u.y, c.position.y + q.y * t, 8, dt), damp(u.z, 1, 4, dt));
    }
  }

  /* -------------------------------------------------------------- frame */

  resize() {
    const w = (this.w = innerWidth);
    const h = (this.h = innerHeight);
    const tall = w / h < 0.85;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.rt?.dispose();
    this.rt = new THREE.WebGLRenderTarget(Math.round(w * this.dpr), Math.round(h * this.dpr), { samples: this.samples, stencilBuffer: false });
    this.out.u.t.value = this.rt.texture;
    const c = this.camera;
    c.aspect = w / h;
    // framed for a laptop; narrower windows keep the width of the picture
    c.fov = THREE.MathUtils.radToDeg(2 * Math.atan((Math.tan(THREE.MathUtils.degToRad(17.5)) * (tall ? 0.88 : Math.max(1, 1.6 / c.aspect))) / (tall ? Math.min(1, c.aspect / 0.52) : 1)));
    c.updateProjectionMatrix();
    this.chars.uniforms.uPx.value = (h * this.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(c.fov / 2)));
    // on a phone held upright each key has its own framing
    const upright = ({ m, ...key }) => {
      if (!tall) return key;
      const { look = key.look, shift = [0, key.shift[0] ? 0.12 : key.shift[1]], cam = key.cam.map((v, i) => key.look[i] + (v - key.look[i]) * (key.at[1] > 3 && key.at[1] < 9 ? 2.05 : 1)) } = m ?? {};
      return { ...key, look, shift, cam };
    };
    this.cuts = CUTS.map(({ from, keys }) => {
      const track = new Track(keys.map(upright), ["cam", "look", "shift", "roll"]);
      track.measure({ all: { top: 0, span: 1 } });
      return { from, track };
    });
    if (this.more && this.tall !== tall) this.say(this.words ?? "");
    this.tall = tall;
    this.dirty = "";
  }

  draw() {
    const r = this.renderer;
    r.setRenderTarget(this.rt);
    r.render(this.scene, this.camera);
    r.setRenderTarget(null);
    this.out.u.uN.value = (this.time * 60) % 97;
    r.render(this.out.scene, this.out.camera);
  }

  start() {
    let last = performance.now();
    const acc = { t: 0, n: 0, bad: 0 };
    this.s = scrollY / innerHeight;
    const loop = (now) => {
      this.raf = requestAnimationFrame(loop);
      const raw = (now - last) / 1000;
      last = now;
      if (document.hidden) return;
      const dt = Math.min(raw, 0.05);
      this.time += dt;
      this.clock.value = this.time;
      const goal = scrollY / innerHeight;
      const to = this.more ? goal : Math.min(goal, 20.3); // the later scenes may still be loading
      const jumped = Math.abs(to - this.s) > 4; // a link, not a scroll: arrive with everything in place
      this.s = this.calm || jumped ? to : damp(this.s, to, 7, dt);
      this.advance(this.s, dt, jumped);
      const word = this.chars.uniforms.uNext; // typing must feel quick, even when frames are slow
      word.value = this.calm ? 1 : Math.min(1, word.value + Math.min(raw, 0.25) * 1.3);
      this.place(this.s, dt);
      if (!this.more && goal > 20.9) {
        // someone jumped ahead while those scenes load: their text on plain black, nothing wrong behind it
        this.dark = true;
        this.renderer.setRenderTarget(null);
        this.renderer.clear();
      } else this.draw();
      this.onFrame?.(this.more ? this.s : goal, this.dark);
      // slow machine: trade sharpness for smoothness
      acc.t += raw;
      if (++acc.n >= 60) {
        const fps = (this.fps = acc.n / acc.t);
        acc.bad = fps < 45 ? acc.bad + 1 : 0;
        if (acc.bad > 1 && this.dpr > 0.7 && !this.lockDpr) {
          this.dpr = Math.max(0.7, this.dpr * 0.84);
          acc.bad = 0;
          this.resize();
        }
        acc.t = acc.n = 0;
      }
    };
    this.raf = requestAnimationFrame(loop);
  }

  onPointer(x, y) {
    this.pointer.set((x / this.w) * 2 - 1, 1 - (y / this.h) * 2);
    this.touching = true;
  }

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.scene?.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [].concat(o.material ?? [])) {
        for (const u of Object.values(m.uniforms ?? {})) u.value?.isTexture && u.value.dispose();
        m.dispose();
      }
    });
    this.env?.dispose();
    this.rt?.dispose();
    this.picture?.dispose();
    this.renderer.dispose();
  }
}
