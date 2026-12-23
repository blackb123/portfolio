// onClick(): what happens behind one button. Interface, server, database, in the order a request meets them.
import * as THREE from "three";
import { lerp, ramp, smooth } from "../conductor";
import { turn } from "../places";

function label(text, h = 0.8, color = "#f4f2ec") {
  const c = document.createElement("canvas");
  const g = c.getContext("2d");
  const font = '600 56px "JetBrains Mono", monospace';
  g.font = font;
  c.width = Math.ceil(g.measureText(text).width) + 8;
  c.height = 80;
  g.font = font;
  g.fillStyle = color;
  g.textBaseline = "middle";
  g.fillText(text, 4, 42);
  const map = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry((h * c.width) / c.height, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  m.geometry.translate((h * c.width) / c.height / 2, 0, 0);
  return m;
}

export function makeDive({ red }) {
  const [x, y, z] = turn.at(turn.last);
  const group = new THREE.Group();
  group.position.set(x, y, z);

  // the interface, pulled apart: every box of a page on its own sheet of glass
  const boxes = [
    // x, y, w, h, depth, name
    [-6.4, 3.4, 13, 1.1, -7, "<Header />"],
    [-6.4, -3.6, 2.8, 6.4, -9, "<Menu />"],
    [2.6, 0.4, 3.7, 2.4, -10.5, "<Product />"],
    [2.6, -3.6, 3.7, 3.4, -12.5, "<Cart />"],
    [-3, -1.6, 5, 4, -15, "<Photo />"],
    [-3, -3.8, 5, 1.6, -17.5, "<Price />"],
    [3.4, -2.2, 3.4, 1.2, -19.5, "<Button onClick>"],
  ];
  const p = [];
  const seg = (a, b) => p.push(...a, ...b);
  for (const [bx, by, w, h, d] of boxes)
    for (const e of [0, 0.35]) {
      const q = [[bx, by, d - e], [bx + w, by, d - e], [bx + w, by + h, d - e], [bx, by + h, d - e]];
      q.forEach((v, i) => seg(v, q[(i + 1) % 4]));
      if (!e) q.forEach((v) => seg(v, [v[0], v[1], d - 0.35]));
    }
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: "#f4f2ec", transparent: true }));
  const glass = new THREE.MeshBasicMaterial({ color: "#f4f2ec", transparent: true, opacity: 0.07, depthWrite: false });
  const ui = new THREE.Group();
  ui.add(lines);
  for (const [bx, by, w, h, d, name] of boxes) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), name.includes("Button") ? red : glass);
    pane.position.set(bx + w / 2, by + h / 2, d);
    const t = label(name, 0.42);
    t.position.set(bx, by + h + 0.3, d);
    ui.add(pane, t);
  }
  group.add(ui);

  // the server room: two rows of machines, lit by the request passing between them
  const N = 15;
  const uniforms = { uT: { value: 0 }, uReq: { value: new THREE.Vector3() }, uOn: { value: 0 } };
  const racks = new THREE.InstancedMesh(
    new THREE.BoxGeometry(3.2, 9.6, 2.5),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: "varying vec3 vP,vW,vN; varying float vI; void main(){ vP=position; vN=normal; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vW=w.xyz; vI=float(gl_InstanceID); gl_Position=projectionMatrix*viewMatrix*w; }",
      fragmentShader: /* glsl */ `
        uniform float uT,uOn; uniform vec3 uReq; varying vec3 vP,vW,vN; varying float vI;
        float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5); }
        void main(){
          // the face toward the aisle is x, the one toward the visitor is z
          vec2 q = abs(vN.x)>.5 ? vec2(vP.z+1.25,vP.y+4.8) : vec2(vP.x+1.6,vP.y+4.8);
          vec2 cell = vec2(.21,.3), id = floor(q/cell), f = fract(q/cell);
          float seam = smoothstep(.0,.07,f.y)*smoothstep(1.,.93,f.y);
          vec3 c = vec3(.022,.023,.026)*(.7+1.3*seam);
          float d = distance(vW,uReq), near = uOn/(1.+d*d*.09);
          float r = h(id+vI*7.), led = smoothstep(.2,.1,length((f-.5)*vec2(.75,1.)));
          float blink = step(.45, h(vec2(r*91., floor(uT*(1.5+r*5.)))));
          float fog = exp(-max(0.,-(vW.z-cameraPosition.z)-10.)*.03);
          led *= smoothstep(3., 19., cameraPosition.z-vW.z); // calm next to the text
          c += led*step(.42,r)*blink*mix(vec3(.75,.74,.7), vec3(1.,.09,.02), clamp(near*1.6,0.,1.))*(.6+1.4*near);
          c += vec3(1.,.07,.02)*near*.75*seam*max(.25,abs(vN.x));
          gl_FragColor = vec4(c*fog,1.);
        }`,
    }),
    N * 2,
  );
  const M = new THREE.Matrix4();
  for (let i = 0; i < N; i++) for (const side of [0, 1]) racks.setMatrixAt(i * 2 + side, M.makeTranslation(side ? 5.4 : -5.4, 0.4, -26 - i * 2.6));
  racks.frustumCulled = false;
  group.add(racks);
  const floor = [];
  for (let i = 0; i <= 8; i++) floor.push(-3.6 + i * 0.9, -4.4, -24, -3.6 + i * 0.9, -4.4, -66);
  const rails = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(floor, 3)), new THREE.LineBasicMaterial({ color: "#2c2d30" }));
  group.add(rails);
  const steps = ["auth(user)", "check(stock)", "pay(order)", "notify(client)"].map((t, i) => {
    const m = label(t, 0.62);
    m.position.set(i % 2 ? 0.2 : -2.9, 1.9 - (i % 2) * 1.2, -31 - i * 7.5);
    group.add(m);
    return m;
  });

  // the request itself
  const req = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 0.42), red);
  group.add(req);

  return {
    group,
    update(s, time, cam) {
      const local = cam.z - z;
      ui.visible = local > -22;
      lines.material.opacity = 0.75;
      racks.visible = rails.visible = s > 36.6 && local > -60;
      const go = ramp(s, 36.95, 39.05);
      // waits in the button, then stays ahead of the camera until it reaches the wall of rows
      const rz = lerp(-19.3, -85.2, go < 0.3 ? go * 0.7 : lerp(0.21, 1, Math.pow((go - 0.3) / 0.7, 1.15)));
      req.position.set(lerp(5.1, -0.6, smooth(ramp(go, 0, 0.3))), lerp(-1.6, 0, smooth(ramp(go, 0, 0.3))), rz);
      req.rotation.set(time * 1.3, time * 0.9, 0);
      req.visible = go < 1 && s > 36.4;
      uniforms.uT.value = time;
      uniforms.uOn.value = ramp(rz, -21, -27);
      uniforms.uReq.value.copy(req.position).add(group.position);
      steps.forEach((m) => {
        m.visible = racks.visible;
        m.material.opacity = ramp(m.position.z - rz, -1, 3) * ramp(local - m.position.z, 3, 8) * (1 - ramp(s, 38.6, 38.85));
      });
    },
  };
}
