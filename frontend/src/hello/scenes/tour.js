// projects.map(open): every project is a flat drawing of itself until its pieces arrive.
import * as THREE from "three";
import { ramp, smooth } from "../conductor";
import { TOUR, turn } from "../places";
import { CUT, STOPS } from "../script";

const [NX, NY] = [10, 7];

function pieces() {
  const p = [];
  const uv = [];
  const c = [];
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++) {
      const [x0, x1, y0, y1] = [i / NX, (i + 1) / NX, j / NY, (j + 1) / NY];
      const r = Math.abs(Math.sin((j * NX + i + 1) * 91.7) * 4375.5) % 1;
      for (const [u, v] of [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]]) {
        p.push((u - 0.5) * TOUR.w, (v - 0.5) * TOUR.h, 0);
        uv.push(u, v);
        c.push((i + 0.5) / NX - 0.5, (j + 0.5) / NY - 0.5, r);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aC", new THREE.Float32BufferAttribute(c, 3));
  return g;
}
function drawing() {
  const p = [];
  const [w, h] = [TOUR.w / 2, TOUR.h / 2];
  for (let i = 0; i <= NX; i++) p.push((i / NX) * TOUR.w - w, -h, 0, (i / NX) * TOUR.w - w, h, 0);
  for (let j = 0; j <= NY; j++) p.push(-w, (j / NY) * TOUR.h - h, 0, w, (j / NY) * TOUR.h - h, 0);
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
}

export async function makeTour({ red, renderer }) {
  const group = new THREE.Group();
  const loader = new THREE.TextureLoader();
  const geo = pieces();
  const grid = drawing();
  const maps = await Promise.all(TOUR.shots.map((n) => loader.loadAsync(`/shots/${n}-s.webp`)));
  const screens = maps.map((map, i) => {
    map.anisotropy = 4; // colours go to the screen as they are in the picture
    renderer.initTexture(map);
    const g = new THREE.Group();
    g.position.fromArray(turn.at(i));
    g.rotation.y = turn.angle(i);
    const uniforms = { map: { value: map }, uB: { value: 0 }, uOut: { value: 0 }, uClick: { value: 0 } };
    const face = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms,
        side: THREE.DoubleSide,
        vertexShader: /* glsl */ `
          attribute vec3 aC; uniform float uB, uOut; varying vec2 vU;
          mat3 turn(vec3 a){ vec3 s=sin(a), c=cos(a); return mat3(c.y*c.z,c.y*s.z,-s.y, s.x*s.y*c.z-c.x*s.z,s.x*s.y*s.z+c.x*c.z,s.x*c.y, c.x*s.y*c.z+s.x*s.z,c.x*s.y*s.z-s.x*c.z,c.x*c.y); }
          void main(){
            vU = uv;
            vec3 mid = vec3(aC.xy*vec2(${TOUR.w.toFixed(1)},${TOUR.h.toFixed(2)}),0.);
            // built from the bottom row up, taken apart from the middle out
            float t = clamp(uB*2. - (aC.y+.5)*.6 - aC.z*.4, 0., 1.); t = 1.-(1.-t)*(1.-t)*(1.-t);
            float o = uOut*uOut*(1.+aC.z);
            vec3 far = vec3((aC.x+(aC.z-.5)*.5)*16., -9.+aC.z*5., 5.+aC.z*8.);
            vec3 p = turn(vec3(aC.z*5.,aC.z*7.,aC.z*3.)*(1.-t) + vec3(aC.y,-aC.x,aC.z-.5)*o*3.)*(position-mid)*smoothstep(0.,.25,t)*(1.-smoothstep(.45,1.1,uOut+aC.z*.2));
            p += mid + far*(1.-t) + vec3(normalize(aC.xy+1e-3)*(3.+aC.z*7.), aC.z*6.)*o;
            gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D map; uniform float uClick; varying vec2 vU;
          void main(){
            vec3 c = gl_FrontFacing ? texture2D(map,vU).rgb : vec3(.06);
            float d = length((vU-vec2(.5,.46))*vec2(1.6,1.));
            float ring = smoothstep(.02,.0,abs(d-uClick*.9))*step(.001,uClick)*(1.-uClick);
            float dot_ = smoothstep(.03,.022,d)*step(.001,uClick);
            c = mix(c, vec3(1.,.09,.02), max(ring,dot_));
            gl_FragColor = vec4(c,1.);
          }`,
      }),
    );
    face.frustumCulled = false;
    const lines = new THREE.LineSegments(grid, new THREE.LineBasicMaterial({ color: "#8d8c88", transparent: true, opacity: 0 }));
    lines.position.z = -0.03;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(TOUR.w, TOUR.h, 0.3).translate(0, 0, -0.2), new THREE.MeshBasicMaterial({ color: "#1d1e20" }));
    g.add(face, lines, slab);
    group.add(g);
    return { g, uniforms, lines, slab };
  });
  // the red block goes ahead and marks the place
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.05, 0.45), red);
  group.add(mark);
  const p = new THREE.Vector3();

  return {
    group,
    update(s) {
      const dark = s > CUT.dive;
      screens.forEach(({ g, uniforms: u, lines, slab }, i) => {
        const { at } = STOPS[i];
        const last = i === STOPS.length - 1;
        g.visible = dark ? last : Math.abs(s - at) < 2.2;
        if (!g.visible) return;
        u.uB.value = ramp(s, at - 0.72, at - 0.18);
        u.uOut.value = last ? ramp(s, CUT.dive - 0.06, CUT.dive + 0.7) * 1.5 : ramp(s, at + 0.26, at + 0.72) * 1.6;
        u.uClick.value = last ? ramp(s, 35.5, 35.95) : 0;
        slab.visible = u.uB.value >= 1 && u.uOut.value === 0;
        lines.visible = !dark && u.uOut.value < 0.6;
        lines.material.opacity = 0.75 * smooth(i ? ramp(s, at - 0.62, at - 0.45) : ramp(s, at - 2, at - 1)) * (1 - u.uOut.value / 0.6);
      });
      const f = Math.min(turn.last - 0.1, Math.max(-0.4, (s - STOPS[0].at) / (STOPS[1].at - STOPS[0].at) - 0.42)); // moves on once a project has been read
      const i = Math.floor(f);
      const spot = i + smooth(ramp(f - i, 0, 0.45));
      const a = turn.angle(spot);
      p.fromArray(turn.at(spot));
      mark.position.set(p.x + Math.cos(a) * 5.55 + Math.sin(a) * 0.2, p.y - 2.6, p.z - Math.sin(a) * 5.55 + Math.cos(a) * 0.2);
      mark.rotation.y = a;
      mark.visible = s < 35.45;
    },
  };
}
