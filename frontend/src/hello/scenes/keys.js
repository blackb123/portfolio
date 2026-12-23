// The rows of the database fall out of the wall and become a keyboard: one block, two ideas.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { clamp, lerp, ramp, smooth } from "../conductor";
import { PAD, turn } from "../places";

/** The official logos, in the order of the three text blocks beside them. */
export const TOOLS = [
  { row: 1, from: 2, logos: ["react", "nextjs", "typescript", "tailwindcss", "vitejs", "framermotion", "pwa"] },
  { row: 2, from: 1, logos: ["nodejs", "python", "fastapi", "php", "csharp", "postgresql", "redis", "mysql", "mongodb", "sqlite"] },
  { row: 3, from: 3, logos: ["n8n", "docker", "nginx", "linux", "githubactions", "whatsapp"] },
];
const CELL = 192;
const SIDE = 5;

async function atlas(list) {
  const c = document.createElement("canvas");
  c.width = c.height = CELL * SIDE;
  const g = c.getContext("2d");
  await Promise.all(
    list.map(async (name, i) => {
      const img = new Image();
      img.width = img.height = 160;
      img.src = `/tools/${name}.${name === "linux" ? "webp" : "svg"}`;
      try {
        await img.decode();
      } catch {
        await new Promise((r) => ((img.onload = r), (img.onerror = r)));
      }
      g.drawImage(img, (i % SIDE) * CELL + 16, Math.floor(i / SIDE) * CELL + 16, CELL - 32, CELL - 32);
    }),
  );
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

export async function makeKeys() {
  const group = new THREE.Group();
  const n = PAD.cols * PAD.rows;
  const [tx, ty] = turn.at(turn.last);
  const logos = TOOLS.flatMap((t, g) => t.logos.map((name, i) => ({ name, c: t.from + i, r: t.row, g })));
  const cells = Array.from({ length: n }, (_, i) => {
    const [c, r] = [i % PAD.cols, Math.floor(i / PAD.cols)];
    const [kc, kr] = [c - 7, r - 5];
    const isKey = kc >= 0 && kc < PAD.across && kr >= 0 && kr < PAD.deep;
    const x = (c - (PAD.cols - 1) / 2) * PAD.pitch;
    const y = ((PAD.rows - 1) / 2 - r) * PAD.pitch;
    const logo = isKey ? logos.findIndex((l) => l.c === kc && l.r === kr) : -1;
    return {
      wall: new THREE.Vector3(tx + x, ty + y, PAD.z),
      home: isKey ? new THREE.Vector3(...turn.key(kc, kr)) : null,
      far: 0,
      rnd: Math.abs(Math.sin(i * 57.3) * 9999) % 1,
      enter: isKey && kc === PAD.enter[0] && kr === PAD.enter[1],
      logo,
      group: logo < 0 ? -1 : logos[logo].g,
    };
  });
  // the request lands in the middle of the wall; the row it writes will be the Enter key
  const enter = cells.find((c) => c.enter);
  const middle = cells[7 * PAD.cols + 13];
  [enter.wall, middle.wall] = [middle.wall, enter.wall];
  for (const c of cells) c.far = c.wall.distanceTo(enter.wall);

  const mesh = new THREE.InstancedMesh(new RoundedBoxGeometry(1.06, 1.06, 0.62, 2, 0.1), new THREE.MeshStandardMaterial({ roughness: 0.55 }), n);
  mesh.frustumCulled = false;
  const tops = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.72, 0.72).translate(0, 0, 0.318),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { map: { value: await atlas(logos.map((l) => l.name)) }, uShow: { value: 0 } },
      vertexShader: `attribute vec2 aCell; varying vec2 vU; varying vec3 vC; void main(){ vU=(uv+vec2(aCell.x,${SIDE - 1}.-aCell.y))/${SIDE}.; vC=instanceColor; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,
      fragmentShader: "uniform sampler2D map; uniform float uShow; varying vec2 vU; varying vec3 vC; void main(){ vec4 c=texture2D(map,vU); gl_FragColor=vec4(c.rgb*vC,c.a*uShow); }",
    }),
    logos.length,
  );
  tops.geometry.setAttribute("aCell", new THREE.InstancedBufferAttribute(new Float32Array(logos.flatMap((_, i) => [i % SIDE, Math.floor(i / SIDE)])), 2));
  tops.frustumCulled = false;
  group.add(mesh, tops);

  const M = new THREE.Matrix4();
  const V = new THREE.Vector3();
  const S = new THREE.Vector3();
  const Q = new THREE.Quaternion();
  const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  const upright = new THREE.Quaternion();
  const C = new THREE.Color();
  const red = new THREE.Color("#ff3d12");
  const white = new THREE.Color("#f1f0ec");
  const grey = new THREE.Color("#6e6d6a");
  const black = new THREE.Color("#686764");
  const lift = cells.map(() => 0);
  for (let i = 0; i < n; i++) mesh.setColorAt(i, grey);
  for (let i = 0; i < logos.length; i++) tops.setColorAt(i, white);

  return {
    group,
    update(s, time, dt) {
      const wave = (s - 39.02) * 26; // how far the news of the new row has travelled
      const active = s > 40.55 && s < 43.5 ? clamp(Math.round(s - 41), 0, 2) : -1;
      tops.visible = s > 40.3;
      tops.material.uniforms.uShow.value = ramp(s, 40.45, 40.85);
      const press = smooth(ramp(s, 44.2, 44.42));
      const type = ramp(s, 40.9, 41) * (1 - ramp(s, 43.4, 43.6));
      cells.forEach((c, i) => {
        const t = smooth(ramp(s, 39.72 + c.rnd * 0.3, 40.35 + c.rnd * 0.3));
        const ring = Math.exp(-Math.pow((c.far - wave) * 0.45, 2)) * ramp(wave, 0, 1);
        V.copy(c.wall);
        V.z += ring * 1.5 + Math.sin(time * 0.8 + c.wall.x * 0.5 + c.wall.y * 0.7) * 0.12 * (1 - t);
        S.setScalar(1);
        if (c.home) {
          V.lerp(c.home, t);
          V.y += Math.sin(t * Math.PI) * (2 + c.rnd * 5);
          V.z += Math.sin(t * Math.PI) * 5;
          Q.slerpQuaternions(upright, flat, t);
          const up = c.group >= 0 && c.group === active ? 0.34 : 0;
          lift[i] = lerp(lift[i], up, 1 - Math.exp(-dt * 9));
          V.y += lift[i] - (c.enter ? press * 0.26 : 0) - (up || c.enter ? 0 : Math.max(0, Math.sin(time * 2.1 + c.rnd * 300) - 0.97) * 5 * type);
        } else {
          V.y -= t * t * 34;
          V.z += t * 6;
          Q.setFromAxisAngle(S.set(c.rnd - 0.5, 0.4, c.rnd).normalize(), t * 5);
          S.setScalar(Math.max(0.001, 1 - t));
        }
        mesh.setMatrixAt(i, M.compose(V, Q, S));
        const shown = ramp(s, 40.2, 40.7);
        if (c.enter) C.copy(grey).lerp(red, ramp(wave, -0.5, 0.5));
        else if (c.logo >= 0) C.copy(grey).lerp(white, shown).multiplyScalar(active < 0 || c.group === active ? 1 : 0.42);
        else C.copy(grey).lerp(black, shown);
        C.lerp(white, ring * 0.5);
        mesh.setColorAt(i, C);
        if (c.logo >= 0) {
          tops.setMatrixAt(c.logo, M);
          tops.setColorAt(c.logo, C.setScalar(active < 0 || c.group === active ? 1 : 0.42));
        }
      });
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      tops.instanceMatrix.needsUpdate = tops.instanceColor.needsUpdate = true;
    },
  };
}
