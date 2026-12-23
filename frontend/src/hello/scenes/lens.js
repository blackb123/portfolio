// deploy(): the finished world, seen in the glasses of the person who keeps watching it.
import * as THREE from "three";
import outline from "../lens.json";
import { FACE, onFace, turn } from "../places";

export function makeLens(picture) {
  const group = new THREE.Group();
  const uniforms = { map: { value: picture }, uFade: { value: 1 }, uShine: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: "varying vec2 vU; varying vec2 vP; void main(){ vP=position.xy; vU=position.xy/vec2(1.36,.85)+.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform float uFade,uShine; varying vec2 vU,vP;
      void main(){
        vec3 c = texture2D(map,clamp(vU,0.,1.)).rgb;
        float g = smoothstep(.09,.0,abs(vP.x+vP.y*.5+.22)) + .6*smoothstep(.03,.0,abs(vP.x+vP.y*.5+.02));
        c += g*.16*uShine;
        gl_FragColor = vec4(c,uFade);
      }`,
  });
  for (const { c, k } of [outline.left, outline.right]) {
    const shape = new THREE.Shape();
    for (let i = 0; i < 96; i++) {
      const th = (i / 96) * Math.PI * 2;
      let r = k[0];
      for (let n = 1; n < 8; n++) r += k[2 * n - 1] * Math.cos(n * th) + k[2 * n] * Math.sin(n * th);
      r *= FACE.h * 0.97;
      shape[i ? "lineTo" : "moveTo"](Math.cos(th) * r, -Math.sin(th) * r);
    }
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat);
    m.position.set(...onFace(...c), turn.lens[2]);
    m.renderOrder = 6;
    group.add(m);
  }
  return { group, uniforms };
}
