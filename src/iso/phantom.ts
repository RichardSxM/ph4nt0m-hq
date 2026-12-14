// The agents: small hovering phantoms with a wavy hem. The lead wears a crown.

import * as THREE from "three";
import { pool } from "./build";

function bodyGeometry(): THREE.BufferGeometry {
  // A dome on a slightly flared skirt, with a scalloped hem.
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.max(0.001, Math.sin(a) * 0.5), 1.0 + Math.cos(a) * 0.5));
  }
  pts.push(new THREE.Vector2(0.52, 0.7), new THREE.Vector2(0.56, 0.35), new THREE.Vector2(0.62, 0.0));
  const g = new THREE.LatheGeometry(pts, 20);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0.05) continue;
    const a = Math.atan2(p.getZ(i), p.getX(i));
    p.setY(i, Math.sin(a * 5) * 0.13);
  }
  g.computeVertexNormals();
  return g;
}

let body: THREE.BufferGeometry | null = null;
const cube = new THREE.BoxGeometry(1, 1, 1);

export class Phantom {
  readonly group = new THREE.Group();
  private inner = new THREE.Group();
  private aura: THREE.Mesh;
  private face = 0;
  constructor(public color: string, lead: boolean, private phase: number) {
    body ??= bodyGeometry();
    const c = new THREE.Color(color);
    const mat = new THREE.MeshLambertMaterial({ color: c, emissive: c.clone().multiplyScalar(0.5), side: THREE.DoubleSide });
    const b = new THREE.Mesh(body, mat);
    b.castShadow = true;
    this.inner.add(b);
    const add = (s: [number, number, number], at: [number, number, number], col: string, gain = 1, lit = false) => {
      const cc = new THREE.Color(col).multiplyScalar(gain);
      const m = new THREE.Mesh(cube, lit ? new THREE.MeshLambertMaterial({ color: cc, emissive: cc.clone().multiplyScalar(0.35) }) : new THREE.MeshBasicMaterial({ color: cc }));
      m.scale.set(...s);
      m.position.set(...at);
      this.inner.add(m);
    };
    // Faces +z. Tall eyes read well at this size.
    for (const x of [-0.19, 0.19]) {
      add([0.17, 0.3, 0.12], [x, 1.02, 0.45], "#081026");
      add([0.07, 0.09, 0.1], [x + 0.04, 1.1, 0.49], "#ffffff", 1.3);
    }
    add([0.13, 0.08, 0.1], [0, 0.76, 0.5], "#081026");
    // Little arms, held up to the keyboard.
    for (const x of [-0.56, 0.56]) {
      const arm = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), mat);
      arm.position.set(x, 0.66, 0.22);
      this.inner.add(arm);
    }
    if (lead) {
      add([0.62, 0.14, 0.62], [0, 1.5, 0], "#ffc53d", 1, true);
      for (const [x, z] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) add([0.14, 0.2, 0.14], [x, 1.66, z], "#ffc53d", 1, true);
    }
    this.aura = pool("floor", [0, 0.03, 0], 2.6, 2.6, color, 0.55);
    this.group.add(this.inner, this.aura);
  }
  /** `yaw` is where it looks (0 = towards the front-left edge). */
  update(t: number, yaw: number, lively: number) {
    const bob = Math.sin(t * (1.6 + lively) + this.phase) * 0.07;
    this.inner.position.y = 0.42 + bob + lively * 0.08;
    let d = (yaw - this.face) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    this.face += d * 0.12;
    this.inner.rotation.y = this.face;
    this.inner.rotation.z = Math.sin(t * 1.1 + this.phase) * 0.03;
  }
  snap(yaw: number) {
    this.face = yaw;
  }
}
