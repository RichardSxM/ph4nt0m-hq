// Draws the 3D office at a low resolution with crisp outlines and a soft glow, so it reads as
// isometric pixel art. The canvas is scaled up by CSS with `image-rendering: pixelated`.

import * as THREE from "three";
import { SOFT_LAYER } from "./build";

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const BRIGHT = `
uniform sampler2D tColor; varying vec2 vUv;
void main(){ vec3 c = texture2D(tColor, vUv).rgb; float l = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(min(c, vec3(4.0)) * smoothstep(0.55, 1.3, l), 1.0); }`;

const BLUR = `
uniform sampler2D tColor; uniform vec2 dir; varying vec2 vUv;
void main(){ vec3 s = texture2D(tColor, vUv).rgb * 0.227;
  s += (texture2D(tColor, vUv + dir*1.38).rgb + texture2D(tColor, vUv - dir*1.38).rgb) * 0.316;
  s += (texture2D(tColor, vUv + dir*3.23).rgb + texture2D(tColor, vUv - dir*3.23).rgb) * 0.070;
  gl_FragColor = vec4(s, 1.0); }`;

const FINAL = `
uniform sampler2D tColor, tNormal, tDepth, tBloomA, tBloomB; uniform vec2 px; uniform float exposure, bloom, edge;
varying vec2 vUv;
float dep(vec2 o){ return texture2D(tDepth, vUv + o*px).r; }
vec3 nor(vec2 o){ return texture2D(tNormal, vUv + o*px).rgb * 2.0 - 1.0; }
float bayer(vec2 p){ vec2 q = mod(floor(p), 4.0); float a = mod(q.x + 2.0*mod(q.y,2.0)*1.0, 4.0);
  return (mod(a*2.0 + q.y*3.0 + floor(q.x/2.0), 8.0) + 0.5) / 8.0 - 0.5; }
void main(){
  vec3 c = texture2D(tColor, vUv).rgb;
  float d = dep(vec2(0.0)); vec3 n = nor(vec2(0.0));
  float far = 0.0, crease = 0.0;
  vec2 o[4]; o[0]=vec2(1,0); o[1]=vec2(-1,0); o[2]=vec2(0,1); o[3]=vec2(0,-1);
  for(int i=0;i<4;i++){
    float dd = d - dep(o[i]);
    far += smoothstep(0.0035, 0.006, dd);
    float same = 1.0 - smoothstep(0.0012, 0.003, abs(dd));
    crease += same * step(0.35, distance(n, nor(o[i]))) * step(0.0, dot(n - nor(o[i]), vec3(0.3, 1.0, 0.45)));
  }
  far = clamp(far, 0.0, 1.0); crease = clamp(crease, 0.0, 1.0);
  c *= 1.0 - 0.6 * far;
  c += c * crease * edge * (1.0 - far) + crease * edge * 0.012 * (1.0 - far);
  c += (texture2D(tBloomA, vUv).rgb * 0.6 + texture2D(tBloomB, vUv).rgb * 0.7) * bloom;
  c = 1.0 - exp(-c * exposure * 1.35);
  c = pow(c, vec3(1.0/2.2));
  c = mix(vec3(dot(c, vec3(0.3,0.59,0.11))), c, 1.12);
  c = floor(c * 52.0 + 0.5 + bayer(gl_FragCoord.xy) * 0.6) / 52.0;
  gl_FragColor = vec4(c, 1.0);
}`;

function quad(frag: string, uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
}

export class PixelRenderer {
  readonly gl: THREE.WebGLRenderer;
  width = 1;
  height = 1;
  private color: THREE.WebGLRenderTarget;
  private normal: THREE.WebGLRenderTarget;
  private blooms: THREE.WebGLRenderTarget[];
  private normalMat = new THREE.MeshNormalMaterial();
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private bright = quad(BRIGHT, { tColor: { value: null } });
  private blur = quad(BLUR, { tColor: { value: null }, dir: { value: new THREE.Vector2() } });
  private final: THREE.ShaderMaterial;

  constructor(exposure: number, bloom: number, edge: number) {
    this.gl = new THREE.WebGLRenderer({ antialias: false, powerPreference: "low-power" });
    this.gl.setPixelRatio(1);
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; // the final pass does its own grading
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.domElement.style.cssText = "width:100%;height:100%;display:block;image-rendering:pixelated";
    const opt = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType };
    this.color = new THREE.WebGLRenderTarget(1, 1, opt);
    this.normal = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.normal.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    this.blooms = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));
    this.final = quad(FINAL, {
      tColor: { value: this.color.texture }, tNormal: { value: this.normal.texture }, tDepth: { value: this.normal.depthTexture },
      tBloomA: { value: this.blooms[0].texture }, tBloomB: { value: this.blooms[2].texture },
      px: { value: new THREE.Vector2() }, exposure: { value: exposure }, bloom: { value: bloom }, edge: { value: edge },
    });
  }

  setSize(w: number, h: number) {
    this.width = w;
    this.height = h;
    this.gl.setSize(w, h, false);
    this.color.setSize(w, h);
    this.normal.setSize(w, h);
    this.blooms[0].setSize(w >> 1, h >> 1);
    this.blooms[1].setSize(w >> 1, h >> 1);
    this.blooms[2].setSize(w >> 3, h >> 3);
    this.blooms[3].setSize(w >> 3, h >> 3);
    this.final.uniforms.px.value.set(1 / w, 1 / h);
  }

  private pass(mat: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.plane.material = mat;
    this.gl.setRenderTarget(to);
    this.gl.render(this.plane, this.flat);
  }
  private glow(a: THREE.WebGLRenderTarget, b: THREE.WebGLRenderTarget, from: THREE.Texture) {
    this.bright.uniforms.tColor.value = from;
    this.pass(this.bright, a);
    this.blur.uniforms.tColor.value = a.texture;
    this.blur.uniforms.dir.value.set(1 / a.width, 0);
    this.pass(this.blur, b);
    this.blur.uniforms.tColor.value = b.texture;
    this.blur.uniforms.dir.value.set(0, 1 / a.height);
    this.pass(this.blur, a);
  }

  render(scene: THREE.Scene, camera: THREE.OrthographicCamera) {
    camera.layers.set(0);
    scene.overrideMaterial = this.normalMat;
    const bg = scene.background;
    scene.background = null;
    this.gl.setRenderTarget(this.normal);
    this.gl.render(scene, camera);
    scene.overrideMaterial = null;
    scene.background = bg;
    camera.layers.enable(SOFT_LAYER);
    this.gl.setRenderTarget(this.color);
    this.gl.render(scene, camera);
    this.glow(this.blooms[0], this.blooms[1], this.color.texture);
    this.glow(this.blooms[2], this.blooms[3], this.color.texture);
    this.pass(this.final, null);
  }

  dispose() {
    this.color.dispose();
    this.normal.dispose();
    this.blooms.forEach((b) => b.dispose());
    this.gl.dispose();
    this.gl.forceContextLoss(); // browsers allow few live contexts; don't wait for garbage collection
  }
}
