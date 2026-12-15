import * as THREE from "three";
import { weather } from "./materials";
import { H, L40, W } from "./container";
import { instancedStacks } from "./port";
import { clamp, easeInOut, ramp, smooth } from "./conductor";
import { liveProjects } from "../data/projects";

// Real sites, shown large. Three stacked 40 ft containers measure 12.2 by 7.8 metres,
// which is almost exactly a landscape screen: each box carries one third of the picture,
// and the thirds slide into line as the reader arrives.

export const MURAL_X = 43.9; // along the river edge of the quay
const STEP = H + 0.02;
const HEIGHT = 3 * STEP;
const GAP = 17;
export const muralZ = (i) => 22 + i * GAP;

/** Stations for the camera script: local +z looks out over the river. */
export const MURALS = Object.fromEntries(
  liveProjects.map((p, i) => [p.slug, { pos: [MURAL_X, 0, muralZ(i)], ry: Math.PI / 2, cam: [0, 4.1, 18.7], look: [0, 3.55, 0] }]),
);

const START = [1.5, -2.9, 2.4]; // how far each third sits out of line, bottom to top

const blank = new THREE.DataTexture(new Uint8Array([214, 214, 208, 255]), 1, 1);
blank.colorSpace = THREE.SRGBColorSpace;
blank.needsUpdate = true;

function makeMural(project, i) {
  const st = MURALS[project.slug];
  const group = new THREE.Group();
  group.position.set(...st.pos);
  group.rotation.y = st.ry;

  const uniforms = { tB: { value: blank }, uMix: { value: 0 } };
  const screen = weather(new THREE.MeshBasicMaterial({ map: blank, toneMapped: false }), {
    key: "mural",
    uniforms,
    pars: "uniform sampler2D tB; uniform float uMix;",
    // the second picture wipes in from the left, one container after the other
    surface: /* glsl */ `
      float row = floor(vMapUv.y*2.999);
      float edge = uMix*1.4-(2.-row)*.2;
      // a sharper mip than the default: these are screens, and small type has to survive
      vec3 A = texture2D(map,vMapUv,-.9).rgb, B = texture2D(tB,vMapUv,-.9).rgb;
      vec3 sc = mix(A, B, smoothstep(-.004,.004,edge-vMapUv.x));
      // ink for pale interfaces, whose greys would wash out in daylight haze; dark ones stay as they are
      diffuseColor.rgb = mix(sc, pow(sc, vec3(1.3)), smoothstep(.25,.85,dot(sc,vec3(.33))))*.93;`,
  });

  const rows = [0, 1, 2].map((r) => {
    const row = new THREE.Group();
    row.position.y = r * STEP;
    const box = instancedStacks([{ x: 0, y: 0, z: 0, color: project.paint, ry: (i + r) % 2 ? Math.PI : 0 }], L40);
    const geo = new THREE.PlaneGeometry(L40, STEP - 0.015).translate(0, STEP / 2, W / 2 + 0.05);
    const uv = geo.attributes.uv;
    // 16:10 pictures on a 1.57:1 stack: 2% of stretch is invisible, a cropped edge is not
    for (let k = 0; k < uv.count; k++) uv.setY(k, (r + uv.getY(k)) / 3);
    const face = new THREE.Mesh(geo, screen);
    row.add(box, face);
    group.add(row);
    return row;
  });

  const pick = new THREE.Mesh(new THREE.BoxGeometry(L40, HEIGHT, W).translate(0, HEIGHT / 2, 0), new THREE.MeshBasicMaterial({ visible: false }));
  pick.userData.slug = project.slug;
  group.add(pick);

  return {
    slug: project.slug,
    group,
    pick,
    screen,
    uniforms,
    shots: project.shots,
    loaded: false,
    /** p: position inside the chapter, 0 to 1 */
    update(p) {
      rows.forEach((row, r) => {
        const t = easeInOut(ramp(p, -0.42 + r * 0.09, 0.02 + r * 0.09));
        row.position.x = START[(r + i) % 3] * (1 - t);
      });
      uniforms.uMix.value = project.shots.length > 1 ? smooth(ramp(p, 0.5, 0.72)) : 0;
    },
  };
}

export function makeMurals() {
  const group = new THREE.Group();
  const list = liveProjects.map(makeMural);
  list.forEach((m) => {
    m.update(-1);
    group.add(m.group);
  });
  return { group, list };
}

/** Pictures arrive after the port is open, nearest first, so they never delay the opening. */
export async function loadMurals(murals, { large, renderer, alive, first }) {
  // ImageBitmap decodes off the main thread; a plain <img> would stall the scroll on upload
  const loader = new THREE.ImageBitmapLoader();
  loader.setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const queue = [...murals.list].sort((a, b) => (b.slug === first) - (a.slug === first));
  for (const m of queue) {
    const maps = await Promise.all(
      m.shots.map((s) =>
        loader.loadAsync(`/shots/${s}${large ? "" : "-s"}.webp`).then(
          (bitmap) => {
            const t = new THREE.Texture(bitmap);
            t.flipY = false; // already flipped while decoding
            t.generateMipmaps = true;
            t.minFilter = THREE.LinearMipmapLinearFilter;
            t.needsUpdate = true;
            t.colorSpace = THREE.SRGBColorSpace;
            t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
            return t;
          },
          () => blank,
        ),
      ),
    );
    if (!alive()) {
      maps.forEach((t) => t !== blank && t.dispose());
      return;
    }
    for (const t of maps) {
      renderer.initTexture(t); // one upload per frame
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
    }
    if (!alive()) return;
    m.screen.map = maps[0];
    m.uniforms.tB.value = maps[1] ?? maps[0];
    m.loaded = true;
    await new Promise((r) => setTimeout(r, 60));
  }
}

export const muralProgress = (s, y) => (s ? clamp((y - s.top) / s.span, -2, 3) : -2);
