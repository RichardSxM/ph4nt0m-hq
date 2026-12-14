// Collects coloured boxes into a few merged meshes, so the whole office is a handful of draw calls.

import * as THREE from "three";

type V3 = [number, number, number];
const UNIT = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
const UP = UNIT.getAttribute("position") as THREE.BufferAttribute;
const UN = UNIT.getAttribute("normal") as THREE.BufferAttribute;

class Bucket {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  add(m: THREE.Matrix4, color: THREE.Color) {
    const n = new THREE.Matrix3().getNormalMatrix(m);
    const v = new THREE.Vector3();
    for (let i = 0; i < UP.count; i++) {
      v.fromBufferAttribute(UP, i).applyMatrix4(m);
      this.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(UN, i).applyMatrix3(n).normalize();
      this.nor.push(v.x, v.y, v.z);
      this.col.push(color.r, color.g, color.b);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
}

/** Objects on this layer glow or are see-through: they are drawn, but never outlined. */
export const SOFT_LAYER = 1;

export class Builder {
  private lit = new Bucket();
  private glow = new Bucket();
  private glass = new Bucket();

  /** A solid box from its low corner. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, gain = 1) {
    this.put(this.lit, [x + w / 2, y + h / 2, z + d / 2], [w, h, d], color, gain);
  }
  /** A box that gives off light. `gain` above 1 blooms. */
  light(x: number, y: number, z: number, w: number, h: number, d: number, color: string, gain = 1.6) {
    this.put(this.glow, [x + w / 2, y + h / 2, z + d / 2], [w, h, d], color, gain);
  }
  pane(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
    this.put(this.glass, [x + w / 2, y + h / 2, z + d / 2], [w, h, d], color, 1);
  }
  /** A box turned around its centre (leaves, chairs, papers). */
  turned(c: V3, s: V3, rot: V3, color: string) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...c), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, "YXZ")), new THREE.Vector3(...s));
    this.lit.add(m, new THREE.Color(color));
  }
  private put(b: Bucket, c: V3, s: V3, color: string, gain: number) {
    b.add(new THREE.Matrix4().makeScale(...s).setPosition(...c), new THREE.Color(color).multiplyScalar(gain));
  }

  meshes(glassOpacity = 0.13): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    const solid = new THREE.Mesh(this.lit.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    solid.castShadow = solid.receiveShadow = true;
    out.push(solid);
    const glow = new THREE.Mesh(this.glow.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true }));
    out.push(glow);
    const glass = new THREE.Mesh(
      this.glass.geometry(),
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: glassOpacity, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    glass.layers.set(SOFT_LAYER);
    glass.renderOrder = 5;
    out.push(glass);
    return out;
  }
}

/** Soft round light pool, laid on floors and walls. */
let poolTex: THREE.Texture | null = null;
export function poolTexture(): THREE.Texture {
  if (poolTex) return poolTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d") as CanvasRenderingContext2D;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  // Steep falloff: the final pass lifts dark tones, so a straight ramp would show a hard rim.
  for (let i = 0; i <= 12; i++) r.addColorStop(i / 12, `rgba(255,255,255,${((1 - i / 12) ** 3.2).toFixed(4)})`);
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  poolTex = new THREE.CanvasTexture(c);
  return poolTex;
}

export function pool(face: "floor" | "x" | "z", at: V3, w: number, h: number, color: string, strength: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: poolTexture(), color: new THREE.Color(color).multiplyScalar(strength), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  if (face === "floor") m.rotation.x = -Math.PI / 2;
  else if (face === "x") m.rotation.y = Math.PI / 2;
  m.position.set(...at);
  m.layers.set(SOFT_LAYER);
  m.renderOrder = 3;
  return m;
}

/** A flat picture drawn on a 2D canvas. Redraw with `paint`, then it uploads itself. */
export class Panel {
  readonly canvas = document.createElement("canvas");
  readonly g: CanvasRenderingContext2D;
  readonly tex: THREE.CanvasTexture;
  readonly mesh: THREE.Mesh;
  constructor(face: "x" | "z" | "floor", at: V3, w: number, h: number, ppu: number, gain = 1, opts: { soft?: boolean; opacity?: number } = {}) {
    this.canvas.width = Math.round(w * ppu);
    this.canvas.height = Math.round(h * ppu);
    this.g = this.canvas.getContext("2d") as CanvasRenderingContext2D;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.magFilter = THREE.NearestFilter;
    this.tex.minFilter = THREE.LinearFilter;
    this.tex.generateMipmaps = false;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: this.tex, color: new THREE.Color(gain, gain, gain), transparent: true, opacity: opts.opacity ?? 1, depthWrite: !opts.soft }),
    );
    if (face === "x") this.mesh.rotation.y = Math.PI / 2;
    else if (face === "floor") this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.set(...at);
    if (opts.soft) this.mesh.layers.set(SOFT_LAYER);
    this.mesh.renderOrder = 2;
  }
  paint(fn: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
    this.g.setTransform(1, 0, 0, 1, 0, 0);
    this.g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    fn(this.g, this.canvas.width, this.canvas.height);
    this.tex.needsUpdate = true;
  }
}
