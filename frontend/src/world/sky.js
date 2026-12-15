import * as THREE from "three";
import { air, NOISE } from "./materials";
import { lerp } from "./conductor";

// One day in Douala: hazy dawn over the Wouri, white noon, long gold, dusk.
const STOPS = [
  { t: 0.0, horizon: "#ffd9b5", zenith: "#7fb0c6", sun: "#ffcf96", haze: "#d9cfc9", sunFog: "#ffdba6", key: 3.4, env: 0.95, az: -62, el: 11, fog: 0.0027, night: 0.3 },
  { t: 0.13, horizon: "#f6e3cb", zenith: "#6fa9c6", sun: "#ffe0b4", haze: "#d8d8d4", sunFog: "#ffeac6", key: 3.8, env: 0.95, az: -112, el: 26, fog: 0.0025, night: 0 },
  { t: 0.3, horizon: "#dfe8e4", zenith: "#5d9dbd", sun: "#fff0d8", haze: "#cfdadb", sunFog: "#fff3dc", key: 4.1, env: 0.9, az: -148, el: 44, fog: 0.0023, night: 0 },
  { t: 0.65, horizon: "#f2e8cf", zenith: "#629fb8", sun: "#ffe9c4", haze: "#d8d8cf", sunFog: "#ffecc8", key: 4.2, env: 0.95, az: -205, el: 42, fog: 0.0022, night: 0 },
  { t: 0.86, horizon: "#fbd3a0", zenith: "#5b8ca6", sun: "#ffcd92", haze: "#cfc0b4", sunFog: "#ffd79c", key: 4.2, env: 0.92, az: -232, el: 21, fog: 0.0025, night: 0.25 },
  { t: 1.0, horizon: "#f6a366", zenith: "#2d4a70", sun: "#ff9a55", haze: "#8f7c86", sunFog: "#ffb06a", key: 3.0, env: 0.72, az: -276, el: 5.5, fog: 0.003, night: 1 },
].map((s) => ({ ...s, ...Object.fromEntries(["horizon", "zenith", "sun", "haze", "sunFog"].map((c) => [c, new THREE.Color(s[c])])) }));

const COLORS = ["horizon", "zenith", "sun", "haze", "sunFog"];
const NUMS = ["key", "env", "az", "el", "fog", "night"];

const state = { horizon: new THREE.Color(), zenith: new THREE.Color(), sun: new THREE.Color(), haze: new THREE.Color(), sunFog: new THREE.Color(), dir: new THREE.Vector3() };

export function skyState(t, out = state) {
  let i = 0;
  while (i < STOPS.length - 2 && t > STOPS[i + 1].t) i++;
  const a = STOPS[i];
  const b = STOPS[i + 1];
  const k = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
  for (const c of COLORS) out[c].lerpColors(a[c], b[c], k);
  for (const n of NUMS) out[n] = lerp(a[n], b[n], k);
  // azimuth: 0 looks out over the river (-z), +90 down the quay (+x)
  const az = THREE.MathUtils.degToRad(out.az);
  const el = THREE.MathUtils.degToRad(out.el);
  out.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  return out;
}

export function makeSky() {
  const uniforms = {
    uHorizon: { value: new THREE.Color() },
    uZenith: { value: new THREE.Color() },
    uSun: { value: new THREE.Color() },
    uSunDir: air.uSunDir,
    uTime: air.uTime,
    tNoise: air.tNoise,
    uHaze: air.uFogColor,
    uSharp: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix)*mat3(modelMatrix)*position,1.); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vD; uniform vec3 uHorizon,uZenith,uSun,uSunDir,uHaze; uniform float uTime,uSharp;
      ${NOISE}
      void main(){
        vec3 d = normalize(vD);
        float y = max(d.y,0.);
        vec3 c = mix(uHorizon, uZenith, 1.-exp(-y*3.1));
        float s = max(dot(d,uSunDir),0.);
        c += uSun * (pow(s,5.)*.16 + pow(s,48.)*.34);
        c += uSun * smoothstep(.99935,.99965,s) * 5. * uSharp;
        // thin equatorial cloud, dragged flat near the horizon
        vec2 q = d.xz/(y+.14);
        float cl = n3(vec3(q*vec2(.9,1.7),uTime*.006))*.6 + n3(vec3(q*vec2(2.3,4.4)+7.,uTime*.01))*.28 + n3(vec3(q*vec2(6.,11.),3.))*.12;
        float m = smoothstep(.5,.82,cl)*smoothstep(.02,.22,y);
        vec3 lit = mix(uHorizon*1.12, uSun*1.15, .25+.5*pow(s,3.));
        c = mix(c, lit, m*.62);
        c = mix(c, mix(uHaze,uHorizon,.5+.5*pow(s,4.)), exp(-y*26.)*.6); // meet the haze on the ground
        gl_FragColor = vec4(c,1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

export function applySky(sky, s) {
  sky.uniforms.uHorizon.value.copy(s.horizon);
  sky.uniforms.uZenith.value.copy(s.zenith);
  sky.uniforms.uSun.value.copy(s.sun);
}

/** A few pre-baked skies for image-based light; the nearest one is used as the day moves. */
export function bakeEnvironments(renderer, steps = 6) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const scene = new THREE.Scene();
  const sky = makeSky();
  sky.uniforms.uSharp.value = 0.2;
  // the ground half of the sphere: warm concrete bounce
  const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 24), new THREE.MeshBasicMaterial({ color: "#6b6459" }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.5;
  scene.add(sky.mesh, ground);
  const keep = air.uSunDir.value.clone();
  const list = [];
  for (let i = 0; i < steps; i++) {
    const s = skyState(i / (steps - 1));
    air.uSunDir.value.copy(s.dir);
    applySky(sky, s);
    ground.material.color.copy(s.horizon).multiplyScalar(0.34);
    list.push(pmrem.fromScene(scene, 0, 0.1, 100).texture);
  }
  air.uSunDir.value.copy(keep);
  pmrem.dispose();
  return list;
}
