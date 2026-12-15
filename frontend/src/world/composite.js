import * as THREE from "three";
import lens from "./lens.json";

// Final image: tone-mapped world, and in the first chapter Brad's portrait in front of
// it. The lens outlines are Fourier curves traced from the photo, so their edge stays
// sharp at any zoom. The canvas is transparent outside the head: the page's h1 sits
// behind it as real text.

const arr = (a) => `float[15](${a.map((v) => v.toFixed(6)).join(",")})`;
const vec = (a) => `vec2(${a.map((v) => v.toFixed(5)).join(",")})`;

export const PORTRAIT_ASPECT = 2100 / 1470;

export function makeComposite() {
  const uniforms = {
    tScene: { value: null },
    tPortrait: { value: null },
    tDepth: { value: null },
    uAspect: { value: 1 },
    uPx: { value: 1 / 900 },
    uHero: { value: 1 },
    uZoom: { value: 0 },
    uScale: { value: 1 }, // portrait height, in viewport heights
    uOrigin: { value: new THREE.Vector2() }, // its top-left corner, same unit
    uPointer: { value: new THREE.Vector2() },
    uTime: { value: 0 },
    uExposure: { value: 1.08 },
    uGlow: { value: 0.5 },
    uReady: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms,
    vertexShader: "varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }",
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D tScene, tPortrait, tDepth;
      uniform float uAspect,uPx,uHero,uZoom,uScale,uTime,uExposure,uGlow,uReady;
      uniform vec2 uOrigin,uPointer;
      const vec2 CL = ${vec(lens.left.c)};
      const vec2 CR = ${vec(lens.right.c)};

      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }

      // Khronos PBR Neutral: keeps paint colours honest
      vec3 neutral(vec3 c){
        const float s = .8-.04, d = .15;
        float x = min(c.r,min(c.g,c.b));
        c -= x<.08 ? x-6.25*x*x : .04;
        float p = max(c.r,max(c.g,c.b));
        if(p<s) return c;
        float n = 1.-(1.-s)*(1.-s)/(p+1.-2.*s);
        c *= n/p;
        return mix(c, vec3(n), 1.-1./(d*(p-n)+1.));
      }
      vec3 toSRGB(vec3 c){ return mix(12.92*c, 1.055*pow(max(c,0.),vec3(1./2.4))-.055, step(.0031308,c)); }

      vec3 world(vec2 uv, float split){
        uv = clamp(uv,.002,.998);
        vec3 c = split > .0002
          ? vec3(textureLod(tScene,uv+vec2(split,0.),0.).r, textureLod(tScene,uv,0.).g, textureLod(tScene,uv-vec2(split,0.),0.).b)
          : textureLod(tScene,uv,0.).rgb;
        vec3 g = textureLod(tScene,uv,4.).rgb*.5 + textureLod(tScene,uv,5.5).rgb*.5;
        c += max(min(g,vec3(2.2))-.85,0.)*uGlow;
        c = neutral(c*uExposure);
        c = toSRGB(c);
        c = mix(c, c*c*(3.-2.*c), .22);
        return c;
      }

      float radius(float th, float k[15]){
        float r = k[0];
        for(int n=1;n<8;n++){ float a = float(n)*th; r += k[2*n-1]*cos(a)+k[2*n]*sin(a); }
        return r;
      }
      const float KL[15] = ${arr(lens.left.k)};
      const float KR[15] = ${arr(lens.right.k)};

      void main(){
        vec2 suv = vUv;
        if(uHero < .5){
          vec3 c = world(suv,0.);
          vec2 q = suv-.5;
          c *= 1.-dot(q,q)*.22;
          c += (hash(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.018;
          gl_FragColor = vec4(c*uReady,uReady); // fades in over the page's own grey
          return;
        }
        // screen position in viewport heights, y down
        vec2 sp = vec2(suv.x*uAspect, 1.-suv.y);
        float ez = uZoom*uZoom*(3.-2.*uZoom);
        vec2 mid = vec2(uAspect*.5,.5);
        vec2 rest = uOrigin + CL*uScale;
        float cover = 1.35*length(mid)/(.074*uScale);
        float Z = exp(log(cover)*pow(uZoom,1.35));
        vec2 sc = mix(rest, mid, smoothstep(0.,.62,uZoom));
        float S = uScale*Z;
        vec2 p = CL + (sp-sc)/S;

        // relief: nearer parts of the face slide further than far ones
        vec2 tuv = vec2(p.x/${PORTRAIT_ASPECT.toFixed(5)}, 1.-p.y);
        float dep = textureLod(tDepth, tuv, 0.).r;
        vec2 par = uPointer*(dep-.62)*.02*(1.-ez);
        vec2 pr = p + par*vec2(1.,-1.);
        tuv = vec2(pr.x/${PORTRAIT_ASPECT.toFixed(5)}, 1.-pr.y);

        bool isL = pr.x < .669;
        vec2 c0 = isL ? CL : CR;
        vec2 q = pr-c0;
        float th = atan(q.y,q.x), rr = length(q);
        float R = isL ? radius(th,KL) : radius(th,KR);
        float d = R-rr;                       // >0 inside the lens
        float w = 1.2*uPx/S;
        float inside = smoothstep(-w,w,d);

        // portrait, softening as we pass it: the focus is beyond the glass
        float lod = smoothstep(.12,.75,uZoom)*4.;
        vec4 ph = textureLod(tPortrait, tuv, lod);
        if(lod>.5){ // four offset taps hide the mip grid
          vec2 o = exp2(lod)*vec2(.62/2100.,.62/1470.);
          ph = ph*.2 + .2*(textureLod(tPortrait,tuv+o,lod)+textureLod(tPortrait,tuv-o,lod)+textureLod(tPortrait,tuv+vec2(o.x,-o.y),lod)+textureLod(tPortrait,tuv+vec2(-o.x,o.y),lod));
        }
        vec2 bd = step(vec2(0.),tuv)*step(tuv,vec2(1.));
        ph.a *= bd.x*(tuv.y<0. ? 1. : bd.y);
        vec3 face = ph.rgb;

        // clear acrylic rim, drawn by light alone once we are close enough to need it
        float rim = smoothstep(.22,.5,uZoom);
        float rw = .0125;
        float u = clamp(-d/rw,0.,1.);
        if(d<0. && d>-rw && rim>0.){
          vec2 n = q/max(rr,1e-4);
          float bevel = sin(u*3.1416);
          vec3 thru = textureLod(tPortrait, tuv + n*vec2(.7,-1.)*cos(u*3.1416)*.018, 3.2).rgb;
          vec3 wcol = world(clamp(suv + n*vec2(1.,-1.)*.09*(1.-u),0.,1.),0.);
          float spec = pow(max(dot(n,normalize(vec2(-.5,-.85))),0.),5.)*pow(bevel,3.);
          float edge = pow(1.-bevel,5.);
          vec3 acr = mix(thru*1.15+.1, wcol, (1.-u)*.6) + spec*.75 + edge*.28;
          face = mix(face, acr, rim);
          ph.a = max(ph.a, rim);
        }

        // world through the lens: a miniature at rest, life-size once we are inside
        vec2 mini = .5 + vec2(q.x,-q.y)/vec2(.215*min(uAspect,1.5), .215)*(1.+6.*rr*rr/.01*.08);
        float g = smoothstep(.30,.96,uZoom);
        vec2 wuv = mix(mini, suv, g);
        float rimBend = pow(1.-clamp(d/.022,0.,1.),2.)*(1.-g*.4);
        vec2 n2 = q/max(rr,1e-4);
        wuv -= n2*vec2(1.,-1.)*rimBend*.10;
        float lum = dot(ph.rgb,vec3(.333));
        vec3 wc = world(wuv, rimBend*.0028);
        float see = mix(.9,1.,smoothstep(.0,.25,uZoom))*uReady;
        float veil = 1.-smoothstep(.02,.3,uZoom);
        vec3 glass = wc*(1.-veil*.5) + veil*lum*lum*.55;     // his eyes and the real glare stay
        glass = mix(ph.rgb, glass, see);
        vec3 col = mix(face, glass, inside);
        float a = max(ph.a*(1.-inside), inside);

        // resolve to the pure world at the end of the move
        float done = smoothstep(.93,1.,uZoom);
        col = mix(col, world(suv,0.), done); a = mix(a,1.,done);
        vec2 v = suv-.5;
        col *= 1.-dot(v,v)*.22*done;
        col += (hash(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.02*a;
        gl_FragColor = vec4(col*a, a);
      }`,
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const tri = new THREE.Mesh(geo, material);
  tri.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(tri);
  return { scene, camera: new THREE.Camera(), uniforms, material };
}
