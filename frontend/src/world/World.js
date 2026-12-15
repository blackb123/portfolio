import * as THREE from "three";
import { air } from "./materials";
import { applySky, bakeEnvironments, makeSky, skyState } from "./sky";
import { makeWater } from "./water";
import { BLOCKS, deckTop, instancedStacks, makeCrane, makeHorizon, makeQuay, makeShip, makeYard, makeYears, merge, mesh, SHIP } from "./port";
import { box, H, L20, namedContainer, OpenContainer, paintOf } from "./container";
import { checkDigit, loadLettering, setAnisotropy } from "./lettering";
import { DIORAMAS } from "./dioramas";
import { makeAssembly } from "./assembly";
import { loadMurals, makeMurals, muralProgress, MURALS } from "./murals";
import { makeComposite, PORTRAIT_ASPECT } from "./composite";
import { buildKeys, CHANNELS, INDEX_BOXES, INDEX_POS, local, PAD, STATIONS, YEARS } from "./timeline";
import { clamp, damp, easeInOut, lerp, localProgress, measureSections, ramp, smooth, Track } from "./conductor";
import { plain, steel } from "./materials";

const tick = () => new Promise((r) => setTimeout(r, 0));

/**
 * One renderer, one scene, one scroll position. React owns the words; this class owns
 * the place. `frame` listeners receive { y, sections } so the DOM can follow.
 */
export class World {
  constructor(canvas, { calm = false, labels }) {
    this.canvas = canvas;
    this.calm = calm;
    this.labels = labels;
    this.listeners = new Set();
    this.pointer = new THREE.Vector2();
    this.pointerS = new THREE.Vector2();
    this.mode = "story";
    this.sections = {};
    this.y = 0;
    this.time = 0;
    this.hover = null;
    this.block = null;
    this.ready = false;
    this.mobile = false;
    this.disposed = false;
    this.gate = 0.16;
    this.tmp = new THREE.Vector3();

    const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "high-performance", stencil: false });
    this.renderer = r;
    r.setClearColor(0x000000, 0);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    r.info.autoReset = false;
    setAnisotropy(r.capabilities.getMaxAnisotropy());

    // Start modest on integrated GPUs and phones; the governor adjusts from there
    const coarse = matchMedia("(pointer: coarse)").matches;
    this.maxDpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 1.75);
    const info = r.getContext().getExtension("WEBGL_debug_renderer_info");
    const gpu = info ? String(r.getContext().getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    const shared = /intel|vega|radeon\(tm\) graphics|mali|adreno|swiftshader/i.test(gpu);
    this.dpr = Math.min(this.maxDpr, shared ? 0.9 : 1.25);
    this.samples = shared ? 2 : 4;
  }

  async load(onProgress = () => {}) {
    const steps = [];
    const step = (w, fn) => steps.push([w, fn]);
    const loader = new THREE.TextureLoader();
    const tex = (url) => loader.loadAsync(url);
    const small = Math.max(window.innerWidth, window.innerHeight) * this.dpr < 1300;

    step(2, async () => {
      this.comp = makeComposite();
      const [p, d] = await Promise.all([tex(small ? "/world/portrait-s.webp" : "/world/portrait.webp"), tex("/world/portrait-depth.webp"), loadLettering()]);
      p.generateMipmaps = true;
      p.minFilter = THREE.LinearMipmapLinearFilter;
      p.premultiplyAlpha = false;
      this.comp.uniforms.tPortrait.value = p;
      this.comp.uniforms.tDepth.value = d;
      this.resize();
      this.measure();
      this.start(); // the portrait is on screen while the port is still being built
    });
    step(1, () => {
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(38, 1, 0.3, 2400);
      this.sky = makeSky();
      this.scene.add(this.sky.mesh);
      this.key = new THREE.DirectionalLight(0xffffff, 3);
      this.key.castShadow = true;
      this.key.shadow.mapSize.setScalar(2048);
      this.key.shadow.bias = -0.0004;
      this.key.shadow.normalBias = 0.05;
      Object.assign(this.key.shadow.camera, { near: 1, far: 260, left: -38, right: 38, top: 38, bottom: -38 });
      this.scene.add(this.key, this.key.target);
      this.fillTint = new THREE.Color("#cfe6ee");
      this.lamps = [air.uLampA.value, air.uLampB.value];
      this.envs = bakeEnvironments(this.renderer);
    });
    step(2, () => {
      this.quay = makeQuay();
      this.horizon = makeHorizon();
      this.scene.add(this.quay, this.horizon);
    });
    step(2, () => {
      this.ship = makeShip();
      this.ship.add(makeYears(YEARS));
      this.scene.add(this.ship);
    });
    step(2, () => {
      this.yard = makeYard();
      this.cranes = [makeCrane(14), makeCrane(STATIONS["voice-agent"].pos[0]), makeCrane(PAD[0]), makeCrane(-142, { raised: true })];
      this.cranes.forEach((c) => this.scene.add(c));
      this.scene.add(this.yard);
      // crane 1 is always busy with ordinary freight
      this.busy = instancedStacks([{ x: 0, y: 0, z: 0, color: "graphite" }], L20);
      this.cranes[0].userData.spreader.add(this.busy);
      this.busy.position.y = -H;
    });
    step(1, () => {
      this.water = makeWater(this.mobile ? 320 : 448);
      this.scene.add(this.water);
    });
    step(1, () => {
      this.murals = makeMurals();
      this.scene.add(this.murals.group);
    });
    const slugs = Object.keys(STATIONS);
    for (const slug of slugs) step(1, () => this.addStation(slug));
    step(1, () => this.addIndex());
    step(1, () => {
      this.assembly = makeAssembly();
      this.assembly.root.position.set(...PAD);
      this.assembly.setLabel(this.labels.yours);
      this.scene.add(this.assembly.root);
    });

    const total = steps.reduce((s, [w]) => s + w, 0) + 3;
    let done = 0;
    for (const [w, fn] of steps) {
      if (this.disposed) return;
      const t0 = performance.now();
      await fn();
      if (import.meta.env.DEV) (window.__load ??= []).push([fn.toString().slice(0, 60).replace(/\s+/g, " "), Math.round(performance.now() - t0)]);
      done += w;
      onProgress(done / total);
      await tick();
    }
    this.resize();
    this.measure();
    // things too small to read in moving water are left out of the mirror
    this.water.userData.skip = [...Object.values(this.stations).map((s) => s.group), ...this.index.map((i) => i.g), this.assembly.root, this.yard];
    // nothing in these groups moves, so stop recomputing their matrices
    for (const g of [this.quay, this.horizon, this.yard, ...this.cranes]) {
      g.updateMatrixWorld(true);
      g.traverse((o) => (o.matrixAutoUpdate = !!o.userData.moves));
    }
    this.setTime(0);
    this.applyStory(true);
    // Everything that will ever be seen is compiled and uploaded now, not mid-scroll
    for (const s of Object.values(this.stations)) s.open(1);
    this.assembly.update(3.5, 0);
    const c0 = performance.now();
    // Compile for the buffer we really draw to: output format is part of a program's identity
    this.renderer.setRenderTarget(this.rt);
    const compiled = this.renderer.compileAsync(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    await compiled;
    if (import.meta.env.DEV) window.__load.push(["compile", Math.round(performance.now() - c0), this.renderer.info.programs.length]);
    if (this.disposed) return;
    onProgress(0.9);
    // Dress rehearsal: draw each scene once, out of sight, so that geometry, textures and
    // GPU pipelines are all in place before the reader gets there.
    const scenes = [...Object.keys(STATIONS).map((k) => [k, 0.5]), [Object.keys(MURALS)[0], -0.42], [Object.keys(MURALS)[1], 0.5], ["index", 0.5], ["stack", 0.5], ["process", 0.55], ["process", 0.95], ["contact", 0.6], ["top", 0]];
    this.rehearsing = true;
    for (const [i, [id, at]] of scenes.entries()) {
      const s = this.sections[id];
      if (s) {
        this.y = s.top + s.span * at;
        this.applyStory();
        this.animate(0);
        this.renderer.shadowMap.needsUpdate = true;
        this.renderer.setRenderTarget(this.rt);
        this.renderer.render(this.scene, this.camera);
        this.renderer.setRenderTarget(null);
      }
      if (import.meta.env.DEV) window.__load.push([`rehearse ${id}`, Math.round(performance.now() - c0), this.renderer.info.programs.length]);
      onProgress(0.9 + (0.1 * (i + 1)) / scenes.length);
      await tick();
      if (this.disposed) return;
    }
    this.rehearsing = false;
    this.snap = true;
    onProgress(1);
    this.renderer.shadowMap.needsUpdate = true;
    this.ready = true;
    loadMurals(this.murals, { large: this.w * this.dpr > 1500 && !this.mobile, renderer: this.renderer, alive: () => !this.disposed, first: this.slug });
  }

  addStation(slug) {
    const st = STATIONS[slug];
    const c = new OpenContainer({
      color: paintOf(st.color),
      title: this.labels.projects[slug].toUpperCase(),
      code: st.code,
      check: checkDigit(st.code),
      inside: st.dark ? "#2c3439" : slug === "online-exam" ? "#5f8484" : "#e6decb",
    });
    c.group.position.set(...st.pos);
    c.group.rotation.y = st.ry;
    c.update = DIORAMAS[slug](c.stage, c);
    const pick = new THREE.Mesh(new THREE.BoxGeometry(L20, H, 2.6).translate(0, H / 2, 0), new THREE.MeshBasicMaterial({ visible: false }));
    pick.userData.slug = slug;
    c.group.add(pick);
    c.pick = pick;
    c.glow = 0;
    (this.stations ??= {})[slug] = c;
    this.scene.add(c.group);

    if (slug === "web-radio") {
      const under = [0, 1, 2].map((t) => ({ x: st.pos[0], y: t * (H + 0.02), z: st.pos[2], ry: st.ry, color: ["graphite", "cream", "navy"][t] }));
      this.scene.add(instancedStacks(under, L20));
    }
    if (slug === "voice-agent") this.cranes[1].userData.place(st.pos[2], st.pos[1] + H);
    if (slug === "school-management") {
      // a yard chassis: skeletal trailer, wheels, landing legs
      const bits = [box(6.4, 0.22, 0.2, 0, -0.14, 0.55, 0.9), box(6.4, 0.22, 0.2, 0, -0.14, -0.55, 0.9)];
      for (const x of [-2.9, -1, 1, 2.9]) bits.push(box(0.16, 0.18, 2.36, x, -0.12, 0, 0.8));
      for (const s of [-1, 1]) bits.push(box(0.12, 1.1, 0.12, 2.2, -0.75, s * 0.75, 0.7));
      const g = new THREE.Group();
      g.add(mesh(merge(bits), steel({ color: "#4d3a2b", vertexColors: true })));
      const wheel = new THREE.CylinderGeometry(0.5, 0.5, 0.3, 24).rotateX(Math.PI / 2);
      const hub = new THREE.CylinderGeometry(0.2, 0.2, 0.33, 16).rotateX(Math.PI / 2);
      const pos = [-2.5, -1.3].flatMap((x) => [-0.95, 0.95].map((z) => [x, -0.86, z]));
      g.add(mesh(merge(pos.map((p) => wheel.clone().translate(...p))), plain({ color: "#1d1d1c", roughness: 0.95 })), mesh(merge(pos.map((p) => hub.clone().translate(...p))), steel({ color: "#b9b4a6" })));
      g.position.copy(c.group.position);
      g.rotation.y = st.ry;
      this.scene.add(g);
    }
  }

  addIndex() {
    this.index = INDEX_BOXES.map(({ slug, color, code, at }) => {
      const g = namedContainer({ color: paintOf(color), title: this.labels.projects[slug].toUpperCase(), code, check: checkDigit(code) });
      const base = new THREE.Vector3(INDEX_POS[0] + (at[0] ? 1 : -1) * (L20 / 2 + 0.16), at[1] * (H + 0.02), INDEX_POS[2]);
      g.position.copy(base);
      const pick = new THREE.Mesh(new THREE.BoxGeometry(L20, H, 2.6).translate(0, H / 2, 0), new THREE.MeshBasicMaterial({ visible: false }));
      pick.userData.slug = slug;
      g.add(pick);
      this.scene.add(g);
      return { slug, g, base, pick, out: 0 };
    });
  }

  /* ------------------------------------------------------------ layout */

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.w = w;
    this.h = h;
    this.mobile = w / h < 0.85;
    const r = this.renderer;
    r.setPixelRatio(this.dpr);
    r.setSize(w, h, false);
    const pw = Math.round(w * this.dpr);
    const ph = Math.round(h * this.dpr);
    if (!this.rt || this.rt.width !== pw || this.rt.height !== ph) {
      this.rt?.dispose();
      this.rt = new THREE.WebGLRenderTarget(pw, ph, {
        // R11G11B10F: HDR at half the bandwidth of RGBA16F, which integrated GPUs feel
        type: THREE.UnsignedInt101111Type,
        format: THREE.RGBFormat,
        samples: this.samples,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        stencilBuffer: false,
      });
    }
    if (this.comp) {
      const u = this.comp.uniforms;
      u.tScene.value = this.rt.texture;
      u.uAspect.value = w / h;
      u.uPx.value = 1 / ph;
      // the portrait stands on the bottom edge of the screen
      const a = w / h;
      const scale = this.mobile ? Math.min(0.6, (a * 1.72) / PORTRAIT_ASPECT) : Math.min(0.86, (a * 0.78) / PORTRAIT_ASPECT);
      u.uScale.value = scale;
      // centre on the face, not on the file
      // on phones the copy card covers the bottom, so he stands a little higher
      u.uOrigin.value.set(a / 2 - 0.669 * scale, 1 - scale + 0.005 - (this.mobile ? 0.1 : 0));
    }
    if (this.camera) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    const kind = this.mobile ? "m" : "d";
    if (this.trackKind !== kind) {
      this.trackKind = kind;
      this.track = new Track(buildKeys(this.mobile), CHANNELS);
    }
  }

  measure() {
    this.sections = measureSections();
    if (this.sections.top && this.track) this.track.measure(this.sections);
    this.max = document.documentElement.scrollHeight - window.innerHeight;
  }

  setLabels(labels) {
    this.labels = labels;
    this.assembly?.setLabel(labels.yours);
  }

  setMode(mode, slug) {
    this.mode = mode;
    this.slug = slug;
    this.snap = true;
    this.jump = true;
  }

  /* ------------------------------------------------------------ frame */

  start() {
    if (this.raf) return;
    let last = performance.now();
    this.acc = { t: 0, n: 0, hold: 0 };
    const loop = (now) => {
      this.raf = requestAnimationFrame(loop);
      if (document.hidden) {
        last = now;
        return;
      }
      const raw = (now - last) / 1000;
      last = now;
      const dt = Math.min(raw, 1 / 20);
      this.govern(raw);
      this.update(dt);
      // the footer or a case study's text fully covers the canvas: let the GPU rest
      const covered = this.mode === "case" ? this.y > this.h * 1.05 : this.sections.contact && this.y > this.sections.contact.top + this.sections.contact.height;
      if (!covered) this.render();
    };
    this.raf = requestAnimationFrame(loop);
  }

  /** Trade resolution for smoothness, slowly, and never the other way mid-scroll. */
  govern(dt) {
    if (!this.ready || this.lockDpr) return;
    const a = this.acc;
    a.t += dt;
    a.n++;
    if (a.t < 1.2) return;
    const fps = a.n / a.t;
    a.t = a.n = 0;
    this.fps = fps;
    const min = this.w * this.h > 1.6e6 ? 0.6 : 0.75;
    a.bad = fps < 42 ? (a.bad ?? 0) + 1 : 0;
    if (a.bad > 1 && this.dpr > min) {
      a.bad = 0;
      this.dpr = Math.max(min, this.dpr * (fps < 26 ? 0.75 : 0.87));
      a.hold = 6;
      this.mirrorEvery = fps < 30 ? 4 : 2;
      this.resize();
    } else if (fps > 57 && this.dpr < this.maxDpr && a.hold-- <= 0) {
      this.dpr = Math.min(this.maxDpr, this.dpr * 1.1);
      a.hold = 8;
      this.resize();
    }
  }

  update(dt) {
    if (this.rehearsing) return; // the portrait alone is on screen
    const target = window.scrollY;
    if (this.snap || this.calm) {
      this.y = target;
      this.snap = false;
    } else this.y = Math.abs(target - this.y) > this.h * 6 ? target : damp(this.y, target, 5.5, dt);
    if (!this.calm) this.time += dt;
    air.uTime.value = this.time;
    this.pointerS.x = damp(this.pointerS.x, this.pointer.x, 3.2, dt);
    this.pointerS.y = damp(this.pointerS.y, this.pointer.y, 3.2, dt);
    const u = this.comp.uniforms;
    u.uTime.value = this.time;
    u.uPointer.value.copy(this.pointerS);
    u.uReady.value = damp(u.uReady.value, this.ready ? 1 : 0, 2.2, dt);
    this.dt = dt;

    const story = this.mode === "story" && this.sections.top;
    // nobody goes through the glass before there is something behind it
    this.gate = this.ready ? damp(this.gate, 1.01, 2.4, dt) : 0.16;
    const z = story ? Math.min(this.gate, clamp((this.y - this.sections.top.top) / (this.sections.top.span * 0.92))) : 1;
    this.zoom = z;
    u.uZoom.value = z;
    u.uHero.value = story && z < 1 ? 1 : 0;

    if (this.ready) {
      if (this.mode === "case") this.applyCase();
      else if (this.sections.top) this.applyStory();
      this.animate(dt);
    }
    for (const fn of this.listeners) fn(this);
  }

  applyStory() {
    let y = this.y;
    if (this.calm) y = this.nearestKey(y);
    const s = this.track.sample(y);
    this.pose(s);
  }

  /** Reduced motion: cut between composed frames instead of flying between them. */
  nearestKey(y) {
    let best = this.track.x[0];
    for (const x of this.track.x) if (Math.abs(x - y) < Math.abs(best - y)) best = x;
    return best;
  }

  applyCase() {
    const mu = MURALS[this.slug];
    if (mu) {
      const p = clamp(this.y / this.h);
      const back = this.mobile ? 1.82 : 1;
      this.pose({
        cam: local(mu, [lerp(1.4, 0, p), 4.1, lerp(17.9, 16.4, p) * back]),
        look: local(mu, [0, 3.6, 0]),
        fov: this.mobile ? 46 : 38,
        shift: this.mobile ? [0, 0.23] : [0.185, 0],
        tod: 0.33,
      });
      return;
    }
    const st = STATIONS[this.slug];
    const p = clamp(this.y / this.h);
    if (st) {
      const d = this.mobile ? 1.7 : 1;
      const cam = local(st, [lerp(1.5, 0.2, p) * d, lerp(1.5, 1.35, p), lerp(6.1, 4.2, p) * d]);
      const look = local(st, [0, 1.16, 0]);
      const order = Object.keys(STATIONS).indexOf(this.slug);
      this.pose({ cam, look, fov: 42, shift: this.mobile ? [0, 0.2] : [0.19, 0.02], tod: 0.36 + order * 0.055 });
    } else {
      const b = this.index.find((i) => i.slug === this.slug) ?? this.index[0];
      const c = b.base;
      this.pose({ cam: [c.x + 1.6, c.y + 1.7, c.z + (this.mobile ? 12 : 8.4)], look: [c.x, c.y + 1.3, c.z], fov: 42, shift: this.mobile ? [0, 0.2] : [0.17, 0.02], tod: 0.7 });
    }
  }

  pose({ cam, look, fov, shift, tod }) {
    const c = this.camera;
    const { w, h } = this;
    c.position.set(...cam);
    this.look ??= new THREE.Vector3();
    this.look.set(...look);
    // a hand-held breath and a little pointer parallax, scaled to the distance
    const dist = c.position.distanceTo(this.look);
    const down = Math.abs(c.position.y - this.look.y) / dist; // looking straight down, parallax would spin the plan
    const k = this.calm ? 0 : Math.min(dist, 24) * 0.03 * (1 - down ** 6);
    c.lookAt(this.look);
    c.translateX(this.pointerS.x * k + Math.sin(this.time * 0.31) * k * 0.12);
    c.translateY(this.pointerS.y * k * 0.55 + Math.sin(this.time * 0.23 + 1) * k * 0.1);
    if (cam[1] > 0) c.position.y = Math.max(0.5, c.position.y);
    c.lookAt(this.look);
    // framed for 16:10; squarer windows keep the width and gain height instead of cropping
    const a = w / h;
    c.fov = this.mobile || a > 1.6 ? fov : THREE.MathUtils.radToDeg(2 * Math.atan((Math.tan(THREE.MathUtils.degToRad(fov / 2)) * 1.6) / a));
    c.setViewOffset(w, h, -shift[0] * w, shift[1] * h, w, h);
    this.setTime(tod);
  }

  setTime(tod) {
    if (this.tod !== undefined && Math.abs(tod - this.tod) < 1e-5) return;
    this.tod = tod;
    const s = skyState(tod);
    applySky(this.sky, s);
    air.uSunDir.value.copy(s.dir);
    air.uFogColor.value.copy(s.haze);
    air.uSunFog.value.copy(s.sunFog);
    air.uFogDensity.value = s.fog;
    air.uNight.value = s.night;
    this.key.color.copy(s.sun);
    this.key.intensity = s.key;
    this.sunDir = s.dir.clone();
    const i = Math.round(tod * (this.envs.length - 1));
    this.scene.environment = this.envs[i];
    this.scene.environmentIntensity = s.env * 1.15;
    this.water.material.uniforms.uSun.value.copy(s.sun);
    this.quay.userData.lampMat.color.set("#ffdca8").multiplyScalar(0.6 + s.night * 7);
    this.comp.uniforms.uGlow.value = 0.32;
    air.uFill.value.copy(s.horizon).lerp(this.fillTint, 0.5).multiplyScalar(0.32 - s.night * 0.12);
    this.assembly?.ember(Math.max(0, (s.night - 0.45) / 0.55) * 0.5);
  }

  animate(dt) {
    const t = this.time;
    const sec = this.sections;
    const y = this.y;
    const story = this.mode === "story";

    // the sun's shadow box follows what we look at
    const focus = this.look;
    const span = clamp(this.camera.position.distanceTo(focus) * 0.9, 20, 74);
    const cam = this.key.shadow.camera;
    if (Math.abs(cam.right - span) > 4) {
      cam.left = cam.bottom = -span;
      cam.right = cam.top = span;
      cam.updateProjectionMatrix();
    }
    const snap = (span * 2) / 2048 * 8;
    const fx = Math.round(focus.x / snap) * snap;
    const fz = Math.round(focus.z / snap) * snap;
    this.key.target.position.set(fx, 0, fz);
    this.key.position.copy(this.sunDir).multiplyScalar(130).add(this.key.target.position);

    // containers open as we arrive and close behind us
    let l = 0;
    for (const [slug, c] of Object.entries(this.stations)) {
      let open;
      if (story) {
        const s = sec[slug];
        const p = s ? (y - s.top) / s.span : -1;
        open = easeInOut(ramp(p, -0.08, 0.3)) * (1 - easeInOut(ramp(p, 1.0, 1.3)));
      } else open = this.slug === slug ? 1 : 0;
      c.open(open);
      const hot = this.hover === slug ? 1 : 0;
      c.glow = damp(c.glow, hot, 8, dt);
      if (open > 0.01) {
        c.update(t + c.glow * 0);
        const lamp = this.lamps[l++];
        if (lamp) {
          const w = open * (slug === "online-exam" ? 1.5 : slug === "voice-agent" ? 1.7 : 2.4) * (1 + c.glow * 0.6);
          const p = c.group.localToWorld(this.tmp.set(0, 1.95, 0.6));
          lamp.set(p.x, p.y, p.z, w);
        }
      }
    }
    while (l < 2) this.lamps[l++].w = 0;

    for (const [i, m] of this.murals.list.entries()) {
      m.update(story ? muralProgress(sec[m.slug], y) : this.slug === m.slug ? 0.4 : -1);
      m.group.visible = story || this.slug === m.slug || Math.abs(i - this.murals.list.findIndex((k) => k.slug === this.slug)) < 3;
    }

    for (const b of this.index) {
      b.out = damp(b.out, this.hover === b.slug ? 1 : 0, 7, dt);
      b.g.position.z = b.base.z + b.out * 0.7;
    }

    // blocks rise when their discipline is chosen
    for (const { id } of BLOCKS) {
      const g = this.yard.userData.blocks[id];
      const on = this.block === id && story && sec.stack && y > sec.stack.top && y < sec.stack.top + sec.stack.span;
      g.userData.lift = damp(g.userData.lift, on ? 1 : 0, 6, dt);
      g.position.y = g.userData.lift * 13;
    }

    // crane 1: pick, lift, travel, lower, forever
    const cyc = (t / 16) % 2;
    const a = cyc < 1 ? cyc : 2 - cyc;
    const lift = smooth(ramp(a, 0.04, 0.32)) * (1 - smooth(ramp(a, 0.7, 0.96)));
    const zc = lerp(19, -12, smooth(ramp(a, 0.26, 0.76)));
    this.cranes[0].userData.place(zc, lerp(zc > 0 ? H + 0.1 : 20.6, 27, lift), Math.sin(t * 1.1) * 0.12 * lift);
    this.cranes[3].userData.place(30, 26);
    // only one box is flying at the end, and it is not this one
    this.busy.visible = !(story && sec.contact && y > sec.contact.top);

    // hanging container sways a little
    const v = this.stations["voice-agent"];
    const sway = this.calm ? 0 : Math.sin(t * 0.7) * 0.05;
    v.group.position.x = STATIONS["voice-agent"].pos[0] + sway;
    this.cranes[1].userData.place(STATIONS["voice-agent"].pos[2], STATIONS["voice-agent"].pos[1] + H, sway);
    this.cranes[1].userData.spreader.rotation.y = STATIONS["voice-agent"].ry;

    // the visitor's container
    const ps = sec.process;
    const s = story && ps ? ramp((y - ps.top) / ps.span, 0.02, 0.8) * 4 + ramp((y - ps.top) / ps.span, 0.8, 1) : 0;
    const asm = this.assembly;
    asm.root.visible = s > 0.02;
    if (asm.root.visible) asm.update(Math.min(s, 4.2), t);
    const c3 = this.cranes[2].userData;
    const k = ramp(s, 4, 5); // crane time
    const cs = sec.contact;
    const out = story && cs ? (y - cs.top) / cs.span : 0;
    const come = smooth(ramp(s, 3.55, 4.08));
    const up = smooth(ramp(k, 0.12, 0.85));
    const over = smooth(ramp(out, -0.25, 0.06));
    const down = smooth(ramp(out, 0.0, 0.2));
    const top = 27;
    const rest = deckTop(3);
    const zDeck = SHIP.z + 8.82;
    let boxY = lerp(0, top, up);
    boxY = lerp(boxY, rest, down);
    const boxZ = lerp(PAD[2], zDeck, over);
    const sail = Math.pow(ramp(out, 0.16, 1), 1.7) * 92;
    this.ship.position.x = sail;
    asm.cargo.position.set(sail, boxY, boxZ - PAD[2]);
    const sy = down >= 1 ? lerp(rest + H, top + H, smooth(ramp(out, 0.2, 0.32))) : Math.max(boxY + H, lerp(24, H, come));
    c3.place(boxZ, sy, 0);

    for (const [i, b] of this.horizon.userData.boats.entries()) {
      b.position.y = -3 + Math.sin(t * 0.9 + i) * 0.06;
      b.rotation.z = Math.sin(t * 0.8 + i * 2) * 0.03;
      b.position.x += dt * (i % 2 ? 0.12 : -0.1);
    }

    // shadows move only when something in frame does; every other frame is plenty
    this.f = (this.f ?? 0) + 1;
    if (this.f % (span > 60 ? 6 : 3) === 0 || this.jump) this.renderer.shadowMap.needsUpdate = true;
    this.jump = false;
    // the mirror matters near the river, not between stacks
    const inYard = this.camera.position.z > 22 && this.camera.position.x < 40;
    this.water.visible = !(inYard && this.look.z > 30);
    // from up here the mirror barely changes between frames
    this.water.userData.every = this.camera.position.y > 9 ? 6 : (this.mirrorEvery ?? 2);
    if (this.hoverDirty) this.pick();
  }

  render() {
    const r = this.renderer;
    r.info.reset();
    if (this.ready) {
      r.setRenderTarget(this.rt);
      r.render(this.scene, this.camera);
      r.setRenderTarget(null);
    }
    r.render(this.comp.scene, this.comp.camera);
  }

  /* ------------------------------------------------------------ input */

  onPointer(x, y) {
    this.pointer.set((x / this.w) * 2 - 1, -((y / this.h) * 2 - 1));
    this.hoverDirty = true;
  }

  pick() {
    this.hoverDirty = false;
    if (!this.ready || this.mode !== "story") return;
    this.ray ??= new THREE.Raycaster();
    this.ray.setFromCamera(this.pointer, this.camera);
    this.ray.far = 60;
    const sec = this.sections;
    const live = (id) => sec[id] && localProgress(sec[id], this.y) > 0 && localProgress(sec[id], this.y) < 1;
    const targets = [];
    for (const [slug, c] of Object.entries(this.stations)) if (live(slug)) targets.push(c.pick);
    for (const m of this.murals.list) if (live(m.slug)) targets.push(m.pick);
    if (live("index")) targets.push(...this.index.map((i) => i.pick));
    let hit = this.ray.intersectObjects(targets, false)[0]?.object.userData.slug ?? null;
    if (hit !== this.hover) {
      this.hover = hit;
      this.onHover?.(hit);
    }
    let block = null;
    if (live("stack")) {
      this.ray.far = 220;
      block = this.ray.intersectObjects(Object.values(this.yard.userData.blocks).map((b) => b.userData.pick), false)[0]?.object.userData.block ?? null;
    }
    if (block !== this.hoverBlock) {
      this.hoverBlock = block;
      this.onBlock?.(block);
    }
  }

  /** Screen position (CSS px) of a discipline block, for its DOM label. */
  project(x, y, z) {
    const p = new THREE.Vector3(x, y, z).project(this.camera);
    return [((p.x + 1) / 2) * this.w, ((1 - p.y) / 2) * this.h];
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.listeners.clear();
    this.scene?.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [].concat(o.material ?? [])) {
        m.map?.dispose();
        m.dispose();
      }
    });
    this.envs?.forEach((e) => e.dispose());
    this.rt?.dispose();
    this.renderer.dispose();
  }
}
