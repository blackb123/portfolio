import * as THREE from "three";

// One set of atmosphere uniforms, shared by every material in the port, so light
// and haze change together as the day passes.
// 3D value noise packed in a 2D texture: one fetch instead of eight hashes per sample.
function noiseTexture() {
  const N = 256;
  const src = new Uint8Array(N * N);
  let a = 20250;
  for (let i = 0; i < src.length; i++) {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    src[i] = a >>> 24;
  }
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      d[i] = src[y * N + x];
      d[i + 1] = src[((y + 239) & 255) * N + ((x + 37) & 255)];
      d[i + 3] = 255;
    }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export const air = {
  tNoise: { value: noiseTexture() },
  uTime: { value: 0 },
  uFogColor: { value: new THREE.Color() },
  uSunFog: { value: new THREE.Color() },
  uSunDir: { value: new THREE.Vector3(0, 0.2, -1) },
  uFogDensity: { value: 0.004 },
  uNight: { value: 0 },
  // Bounce light and the two interior lamps are plain Lambert, added once per pixel.
  // Three real lights would cost a full BRDF each on every surface in the port.
  uFill: { value: new THREE.Color() },
  uFillDir: { value: new THREE.Vector3(0.566, -0.123, 0.815) },
  uLampA: { value: new THREE.Vector4() }, // xyz position, w intensity
  uLampB: { value: new THREE.Vector4() },
};

export const NOISE = /* glsl */ `
uniform sampler2D tNoise;
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  vec2 uv = i.xy+vec2(37.,239.)*i.z+f.xy;
  vec2 rg = textureLod(tNoise,(uv+.5)/256.,0.).rg;
  return mix(rg.x,rg.y,f.z); }
`;

export const AIR_PARS = /* glsl */ `
uniform vec3 uFogColor; uniform vec3 uSunFog; uniform vec3 uSunDir; uniform float uFogDensity; uniform float uTime; uniform float uNight;
vec3 applyAir(vec3 col, vec3 wp){
  vec3 V = wp - cameraPosition; float d = length(V); V /= d;
  float k = .022; float vy = V.y*d*k;
  float od = uFogDensity * d * exp(-max(cameraPosition.y,0.)*k) * (abs(vy)>1e-3 ? (1.-exp(-vy))/vy : 1.);
  float fa = 1.-exp(-max(od,0.));
  float s = max(dot(V,uSunDir),0.);
  vec3 fc = mix(uFogColor, uSunFog, pow(s,6.)*.75);
  return mix(col, fc, fa);
}
`;

// Rolled-steel corrugation as a shading trick, for the thousand boxes seen from afar.
// Returns (slope along the panel, depth of the groove).
const RIB_PARS = /* glsl */ `
varying vec3 vT; varying vec3 vO;
vec2 rib(vec3 l, vec3 o){
  bool roof = o.y>.5, side = abs(o.z)>.5, end = o.x<-.5;
  if(!(roof||side||end) || (!roof && (l.y<.2||l.y>2.44))) return vec2(0.);
  float pitch = roof ? .42 : .28;
  float u = (end ? l.z : l.x)/pitch;
  float fade = 1.-smoothstep(.18,.5,fwidth(u));
  float f = fract(u);
  float dn = smoothstep(.28,.32,f)*smoothstep(.52,.48,f), up = smoothstep(.78,.82,f);
  float deep = smoothstep(.3,.5,f)*smoothstep(1.,.8,f);
  return vec2((up-dn)*(roof?.26:.5)*(1.-.8*uNight), deep)*fade;
}`;

const CHEAP_LIGHTS = /* glsl */ `
{
  vec3 Nw = inverseTransformDirection(normal, viewMatrix);
  vec3 e = uFill*max(dot(Nw,uFillDir),0.);
  e += lampLight(uLampA,Nw) + lampLight(uLampB,Nw);
  reflectedLight.indirectDiffuse += e*diffuseColor.rgb;
}`;
const LAMP_PARS = /* glsl */ `
uniform vec3 uFill; uniform vec3 uFillDir; uniform vec4 uLampA; uniform vec4 uLampB;
vec3 lampLight(vec4 l, vec3 n){
  if(l.w<.01) return vec3(0.);
  vec3 d = l.xyz-vW; float r2 = dot(d,d);
  if(r2>121.) return vec3(0.);
  float f = 1.-r2/121.;
  return vec3(1.,.9,.76)*l.w*f*f*(.25+.75*max(dot(n,d)/sqrt(r2),0.))/(1.+r2*.9);
}`;

/**
 * Extends a built-in material with our haze plus optional surface code.
 * `surface` runs after color_fragment (edit diffuseColor), `rough` after roughness,
 * `glow` after emissive. vW is the world position, vL the local one.
 */
export function weather(material, { surface = "", rough = "", glow = "", pars = "", key = "base", uniforms = {}, ribs = false } = {}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, air, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vW; varying vec3 vL;${ribs ? "varying vec3 vT; varying vec3 vO;" : ""}`)
      .replace(
        "#include <project_vertex>",
        /* glsl */ `#include <project_vertex>
        vec4 wp_ = vec4(transformed,1.); vL = transformed;
        #ifdef USE_INSTANCING
          wp_ = instanceMatrix*wp_;
        #endif
        vW = (modelMatrix*wp_).xyz;${
          ribs
            ? `
        vO = normal; vec3 tl = abs(normal.x)>.5 ? vec3(0.,0.,1.) : vec3(1.,0.,0.);
        vT = normalMatrix * mat3(instanceMatrix) * tl;`
            : ""
        }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vW; varying vec3 vL;\n${AIR_PARS}\n${LAMP_PARS}\n${NOISE}\n${ribs ? RIB_PARS : ""}\n${pars}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${surface}${ribs ? "\ndiffuseColor.rgb *= 1.-.2*rib(vL,vO).y;" : ""}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${ribs ? "normal = normalize(normal + vT*rib(vL,vO).x);" : ""}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${rough}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${glow}`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${CHEAP_LIGHTS}`)
      .replace("#include <fog_fragment>", "gl_FragColor.rgb = applyAir(gl_FragColor.rgb, vW);");
  };
  material.customProgramCacheKey = () => `air-${key}`;
  return material;
}

// Salt, sun and handling: streaks fall from the top rail, rust collects at the bottom.
const PAINT_WEAR = /* glsl */ `
  float big = n3(vW*.35);
  float streak = n3(vec3(vW.x*2.6, vW.y*.28, vW.z*2.6));
  float fine = n3(vW*7.);
  diffuseColor.rgb *= .84 + .24*big;
  float fade = smoothstep(.35,.95,streak)*.22;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb,vec3(.33)))*1.15+.04, fade);
  float low = smoothstep(.3,.02,vL.y) + smoothstep(2.48,2.6,vL.y)*.5;
  float chip = n3(vW*vec3(21.,13.,21.));
  float rust = smoothstep(.74,.84, chip*.52+streak*.3+low*.2);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17,.07,.032)*(0.7+fine*.6), rust*.7);
`;

export const paint = (opts = {}) =>
  weather(new THREE.MeshStandardMaterial({ roughness: 0.58, metalness: 0.12, ...opts }), {
    key: opts.map ? "paint-map" : opts.vertexColors ? "paint-vc" : "paint",
    surface: PAINT_WEAR,
    rough: "roughnessFactor = clamp(roughnessFactor + rust*.35 - (1.-big)*.12, .2, 1.);",
  });

/** Same paint for instanced stacks, with the ribs shaded in. */
export const stackPaint = () =>
  weather(new THREE.MeshStandardMaterial({ roughness: 0.58, metalness: 0.12, vertexColors: true }), {
    key: "stack",
    ribs: true,
    surface: PAINT_WEAR,
    rough: "roughnessFactor = clamp(roughnessFactor + rust*.35 - (1.-big)*.12, .2, 1.);",
  });

export const plain = (opts = {}) =>
  weather(new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0, ...opts }), { key: opts.map ? "plain-map" : "plain" });

export const steel = (opts = {}) =>
  weather(new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.25, ...opts }), {
    key: "steel",
    surface: "float big=n3(vW*.5); diffuseColor.rgb *= .82+.28*big;",
  });

export const glow = (color, intensity = 1, opts = {}) => {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), ...opts });
  return weather(m, { key: opts.map ? "glow-map" : "glow" });
};

export { PAINTS } from "./paints";
