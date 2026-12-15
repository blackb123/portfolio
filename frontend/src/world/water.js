import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { air, AIR_PARS, NOISE } from "./materials";

export const WATER_Y = -3;

/** The Wouri: slow tidal water with a true mirror of the port in it. */
export function makeWater(size = 512) {
  const geo = new THREE.PlaneGeometry(2600, 2600, 1, 1);
  const shader = {
    name: "Wouri",
    uniforms: {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      uDeep: { value: new THREE.Color("#2c3a33") },
      uSun: { value: new THREE.Color() },
    },
    vertexShader: /* glsl */ `uniform mat4 textureMatrix; varying vec4 vU; varying vec3 vP;
      void main(){ vU = textureMatrix*vec4(position,1.); vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse; uniform vec3 uDeep; uniform vec3 uSun; varying vec4 vU; varying vec3 vP;
      ${AIR_PARS}
      ${NOISE}
      float hgt(vec2 p){ float t=uTime;
        return n3(vec3(p*.22+vec2(t*.10,t*.04),t*.12))*.9 + n3(vec3(p*.75-vec2(t*.16,-t*.1),t*.22))*.34 + n3(vec3(p*2.3+vec2(t*.2,t*.3),t*.4))*.12; }
      void main(){
        vec3 V = vP-cameraPosition; float d = length(V); V/=d;
        float lod = max(exp(-d*.006),.3);
        vec2 p = vP.xz; float e=.22; float h=hgt(p);
        vec3 N = normalize(vec3((h-hgt(p+vec2(e,0.)))*.34*lod, e, (h-hgt(p+vec2(0.,e)))*.34*lod));
        vec2 uv = vU.xy/vU.w + N.xz*vec2(.16,.34)*(.35+.65*lod);
        vec3 refl = texture2D(tDiffuse,uv).rgb;
        float f = .04+.96*pow(1.-max(dot(-V,N),0.),4.2);
        vec3 c = mix(uDeep*(.55+.5*uFogColor), refl, clamp(f*1.05,0.,.94));
        vec3 R = reflect(V,N);
        c += uSun*pow(max(dot(R,uSunDir),0.),220.)*2.4;
        gl_FragColor = vec4(applyAir(c,vP),1.);
      }`,
  };
  const water = new Reflector(geo, { shader, textureWidth: size, textureHeight: size, clipBias: 0.02, multisample: 0 });
  Object.assign(water.material.uniforms, air);
  water.rotation.x = -Math.PI / 2;
  water.position.y = WATER_Y;
  water.frustumCulled = false;
  // Only re-render the mirror while the water matters, and at most every `every` frames
  const render = water.onBeforeRender.bind(water);
  water.userData = { live: true, every: 2 };
  let tick = 0;
  water.onBeforeRender = (...a) => {
    if (!water.userData.live && tick > 0) return;
    if (tick++ % water.userData.every !== 0) return;
    const skip = water.userData.skip ?? [];
    const seen = skip.map((o) => o.visible);
    skip.forEach((o) => (o.visible = false));
    render(...a);
    skip.forEach((o, i) => (o.visible = seen[i]));
  };
  return water;
}
