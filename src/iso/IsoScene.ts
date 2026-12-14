// The isometric office: one fixed room plus the live parts (agents, screens, pull requests, pods).

import * as THREE from "three";
import type { AgentState, Environment, OfficeSnapshot, PullRequest } from "../data/types";
import { officeSign } from "../data/names";
import { reviewToolLabel, useOffice } from "../store/office";
import { ui, useUi, type FocusTarget } from "../store/ui";
import { reviewStyle, stateStyle } from "../theme/tokens";
import { Builder, Panel, pool } from "./build";
import { look as L } from "./looks";
import { Phantom } from "./phantom";
import { PixelRenderer } from "./pixelRenderer";
import { BAY_D, BAY_Z, BELT_X, BELT_Z, BH, buildRoom, D, GATE, LEAD, POD_X, POD_Z, W, type Bay } from "./room";

const FONT = (px: number) => `${px}px "Departure Mono"`;
const VIEW = new THREE.Vector3(1, Math.SQRT2 / Math.sqrt(3), 1).normalize(); // 2:1 pixel isometric

interface Hit {
  kind: "agent" | "plan" | "prs" | "env";
  id: string;
  box: THREE.Box3;
}

interface Cube {
  pr: PullRequest;
  s: number; // distance along the belt
  mesh: THREE.Mesh;
  halo: THREE.Mesh;
}

interface Pod {
  env: Environment;
  cube: THREE.Mesh;
  color: string;
}

export class IsoScene {
  private r = new PixelRenderer(L.exposure, L.bloom, L.edgeLight);
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 160);
  private room = new THREE.Group();
  private live = new THREE.Group();
  private key = "";
  private bays: Bay[] = [];
  private phantoms = new Map<string, { p: Phantom; lead: boolean; sign: Panel | null }>();
  private monitors: { id: string; panel: Panel; seed: number }[] = [];
  private plan: Panel | null = null;
  private gate: Panel | null = null;
  private leds: { mesh: THREE.InstancedMesh; rack: number[] } | null = null;
  private pods: Pod[] = [];
  private cubes = new Map<number, Cube>();
  private dashes: THREE.Mesh[] = [];
  private hits: Hit[] = [];
  private seen = false;
  private host: HTMLElement | null = null;
  private raf = 0;
  private last = 0;
  private t = 0;
  private slow = 1;
  private zoom = 1;
  private at = new THREE.Vector3(W / 2 + 0.6, 0, D / 2 + 0.2);
  private to = this.at.clone();
  private zoomTo = 1;
  private cleanups: (() => void)[] = [];
  private reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  async init(host: HTMLElement) {
    this.host = host;
    await Promise.all([document.fonts.load(FONT(11)), document.fonts.load(FONT(22))]).catch(() => undefined);
    if (!this.host) return;
    host.appendChild(this.r.gl.domElement);
    this.scene.background = new THREE.Color(L.bg);
    this.scene.add(this.room, this.live);
    this.scene.add(new THREE.HemisphereLight(L.hemi[0], L.hemi[1], L.hemi[2]));
    const moon = new THREE.DirectionalLight(L.moon[0], L.moon[1]);
    moon.position.set(W / 2 + 16, 34, -6);
    moon.target.position.set(W / 2, 0, D / 2);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    Object.assign(moon.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 });
    moon.shadow.bias = -0.0008;
    moon.shadow.normalBias = 0.04;
    this.scene.add(moon, moon.target);

    const ro = new ResizeObserver(() => this.resize());
    ro.observe(host);
    this.cleanups.push(() => ro.disconnect());
    this.cleanups.push(
      useUi.subscribe((s, p) => {
        if (s.focus && s.focus !== p.focus) this.focusOn(s.focus.target);
        if (s.zoomRequest && s.zoomRequest !== p.zoomRequest) this.zoomBy(s.zoomRequest.delta);
      }),
    );
    this.input(this.r.gl.domElement);
    this.resize();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      if (now - this.last < 32) return; // 30 fps is plenty for pixel art
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.frame(dt);
    };
    this.raf = requestAnimationFrame(loop);
    if (import.meta.env.DEV) Object.assign(window, { __hqScene: this, __hqStore: useOffice, __hqUi: ui });
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.cleanups.forEach((f) => f());
    this.host = null;
    this.r.dispose();
    this.r.gl.domElement.remove();
  }

  // ------------------------------------------------------------ camera

  private resize() {
    if (!this.host) return;
    const px = window.devicePixelRatio >= 2 ? 1.5 : 2; // CSS pixels per art pixel
    this.r.setSize(Math.max(2, Math.ceil(this.host.clientWidth / px)), Math.max(2, Math.ceil(this.host.clientHeight / px)));
    this.aim();
  }

  /** Places the camera so the point of interest sits in the free area beside the panels. */
  private aim() {
    if (!this.host) return;
    const cw = this.host.clientWidth;
    const ch = this.host.clientHeight;
    const { drawer, drawerWidth, drawerMaximized } = useUi.getState();
    const right = !drawer || drawer.kind === "boards" || drawerMaximized ? 12 : Math.min(drawerWidth, cw - 32) + 20;
    const left = cw > 900 ? 300 : 12;
    const top = 70;
    const bottom = 12;
    const unitsW = 35.5;
    const unitsH = 25;
    const perUnit = Math.max(8, Math.min((cw - left - Math.min(right, 320)) / unitsW, (ch - top - bottom) / unitsH)) * this.zoom;
    const hw = cw / perUnit / 2;
    const hh = ch / perUnit / 2;
    const ox = (left - right) / 2 / perUnit;
    const oy = (top - bottom) / 2 / perUnit;
    this.cam.left = -hw - ox;
    this.cam.right = hw - ox;
    this.cam.top = hh + oy;
    this.cam.bottom = -hh + oy;
    const c = this.at.clone();
    c.y += 1.6 / this.zoom;
    this.cam.position.copy(c).addScaledVector(VIEW, 70);
    this.cam.lookAt(c);
    this.cam.updateProjectionMatrix();
  }

  private zoomBy(d: number) {
    this.zoomTo = Math.max(0.7, Math.min(4, this.zoomTo * 1.25 ** d));
    if (this.zoomTo <= 1) this.to.set(W / 2 + 0.6, 0, D / 2 + 0.2);
  }

  private focusOn(f: FocusTarget) {
    const hit = f.kind === "home" ? null : this.hits.find((h) => (f.kind === "agent" ? h.kind === "agent" && h.id === f.id : f.kind === "env" ? h.kind === "env" && h.id === f.name : h.kind === f.kind));
    if (!hit) {
      this.to.set(W / 2 + 0.6, 0, D / 2 + 0.2);
      this.zoomTo = 1;
      return;
    }
    hit.box.getCenter(this.to);
    this.to.y = 0;
    this.zoomTo = f.kind === "agent" ? 1.7 : 1.35;
  }

  // ------------------------------------------------------------ building the live parts

  private sync(snap: OfficeSnapshot) {
    const workers = snap.config.team.filter((a) => !a.isLead);
    const key = JSON.stringify([snap.config.team.map((a) => [a.id, a.name, a.color]), snap.environments.map((e) => e.name), snap.config.project.officeName, snap.config.workflow.review]);
    if (key === this.key) return;
    this.key = key;
    this.room.clear();
    this.live.clear();
    this.phantoms.clear();
    this.monitors = [];
    this.pods = [];
    this.cubes.clear();
    this.hits = [];
    this.seen = false;
    const envs = snap.environments;
    const room = buildRoom(workers.map((a) => a.id), Math.max(1, envs.length * 3), envs.length, officeSign(snap.config.project.officeName));
    this.bays = room.bays;
    this.room.add(room.group);

    // plan wall
    this.plan = new Panel("x", [0.26, 2.74, 7.7], 10, 3, 13, 1.25);
    this.live.add(this.plan.mesh);
    this.hits.push({ kind: "plan", id: "plan", box: new THREE.Box3(new THREE.Vector3(0, 1, 2.6), new THREE.Vector3(0.6, 4.5, 12.8)) });

    // lead
    const lead = snap.config.team.find((a) => a.isLead);
    if (lead) {
      const p = new Phantom(lead.color, true, 0);
      p.group.position.set(LEAD.x - 0.1, 0.25, LEAD.z - 2.2);
      p.group.scale.setScalar(1.15);
      this.live.add(p.group);
      const sign = new Panel("z", [LEAD.x - 0.2, 0.56, LEAD.z + 1.38], 3.9, 0.95, 13, 1.35);
      this.live.add(sign.mesh);
      this.phantoms.set(lead.id, { p, lead: true, sign });
      p.snap(0.6);
      for (const [dx, seed] of [[-1.25, 0], [0.85, 4]]) this.monitor(lead.id, LEAD.x + dx, 1.21, LEAD.z - 0.55, 1.6, 0.95, seed, true);
      this.hits.push({ kind: "agent", id: lead.id, box: new THREE.Box3(new THREE.Vector3(LEAD.x - 3.2, 0, LEAD.z - 3), new THREE.Vector3(LEAD.x + 2.9, 2.4, LEAD.z + 1.4)) });
    }

    // workers
    for (const [i, bay] of this.bays.entries()) {
      const a = workers[i];
      const p = new Phantom(a.color, false, i * 1.7 + 1);
      p.group.position.set(bay.x + bay.w / 2 + 0.1, 0, BAY_Z + 2.75);
      if (bay.w < 3.6) p.group.scale.setScalar(0.85);
      this.live.add(p.group);
      const sw = Math.min(bay.w - 0.4, 4.6);
      const sign = new Panel("z", [bay.x + bay.w / 2 + 0.1, 3.14, BAY_Z + 0.14], sw, 1.05, 13, 1.35);
      this.live.add(sign.mesh);
      this.phantoms.set(a.id, { p, lead: false, sign });
      const n = bay.w > 5 ? 3 : bay.w > 3.6 ? 2 : 1;
      const mw = Math.min(1.5, (bay.w - 1.6) / n);
      for (let m = 0; m < n; m++) this.monitor(a.id, bay.x + bay.w / 2 + 0.1 + (m - (n - 1) / 2) * (mw + 0.1), 1.2, BAY_Z + 0.5, mw, 0.95, i * 5 + m, false);
      const glow = new THREE.PointLight(L.cool, 9 * L.coolPower, 5, 1.6);
      glow.position.set(bay.x + bay.w / 2, 1.9, BAY_Z + 1.7);
      this.live.add(glow, pool("floor", [bay.x + bay.w / 2, 0.04, BAY_Z + 2.6], bay.w * 1.1, 4, L.cool, 0.4 * L.coolPower));
      this.hits.push({ kind: "agent", id: a.id, box: new THREE.Box3(new THREE.Vector3(bay.x, 0, BAY_Z), new THREE.Vector3(bay.x + bay.w, 2.6, BAY_Z + BAY_D)) });
    }

    // rack lights
    const per = 13 * 4;
    const racks = Array.from({ length: 9 }, (_, i) => i);
    const leds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.07, 0.04), new THREE.MeshBasicMaterial(), racks.length * per);
    const m = new THREE.Matrix4();
    const rack: number[] = [];
    let k = 0;
    for (const i of racks)
      for (let row = 0; row < 13; row++)
        for (let c = 0; c < 4; c++) {
          m.setPosition(12.6 + i * 1.55 + 0.3 + c * 0.26, 0.61 + row * 0.31, 1.76);
          leds.setMatrixAt(k, m);
          leds.setColorAt(k++, new THREE.Color("#000"));
          rack.push(i);
        }
    this.leds = { mesh: leds, rack };
    this.live.add(leds);

    this.buildPods(snap);

    const dash = new THREE.MeshBasicMaterial({ color: new THREE.Color(L.cool).multiplyScalar(1.5) });
    const dashShape = new THREE.BoxGeometry(0.7, 0.04, 0.14);
    this.dashes = Array.from({ length: Math.floor((this.end - 1.6) / 1.55) }, () => new THREE.Mesh(dashShape, dash));
    this.live.add(...this.dashes);

    // belt lettering and gate
    const word = (txt: string, face: "x" | "z", at: [number, number, number], w: number, color: string) => {
      const p = new Panel(face, at, w, 0.85, 14, 1.8);
      p.paint((g, cw, ch) => {
        g.fillStyle = color;
        g.font = FONT(11);
        g.textBaseline = "middle";
        g.textAlign = "center";
        g.fillText(txt, cw / 2, ch / 2 + 1);
      });
      this.live.add(p.mesh);
    };
    word("CODE", "z", [3.4, BH / 2 + 0.06, BELT_Z + 0.82], 3.4, L.screenInk);
    word("DEPLOY", "x", [BELT_X + 0.94, BH / 2 + 0.06, 13.2], 4.4, L.screenInk);
    if (snap.config.workflow.review.enabled) word("REVIEW", "z", [GATE.x - 4, BH / 2 + 0.06, BELT_Z + 0.82], 4.4, L.warm);
    this.gate = new Panel("z", [GATE.x + 0.05, 2.48, BELT_Z + 1.35], 2.3, 0.56, 14, 1.6);
    this.live.add(this.gate.mesh);
    this.hits.push({ kind: "prs", id: "prs", box: new THREE.Box3(new THREE.Vector3(GATE.x - 1.4, 0, BELT_Z - 1.2), new THREE.Vector3(GATE.x + 1.5, 3, BELT_Z + 1.4)) });
    this.slow = 1;
  }

  private monitor(id: string, x: number, y: number, z: number, w: number, h: number, seed: number, seeThrough: boolean) {
    const b = new Builder();
    if (!seeThrough) b.box(x - w / 2 - 0.05, y - 0.05, z - 0.08, w + 0.1, h + 0.1, 0.07, L.metalDark);
    b.box(x - 0.08, 1.04, z - 0.07, 0.16, y - 1.0, 0.06, L.metal);
    const [solid] = b.meshes();
    const panel = new Panel("z", [x, y + h / 2, z + 0.01], w, h, 15, seeThrough ? 1.2 : 1.35, seeThrough ? { opacity: 0.9 } : {});
    this.live.add(solid, panel.mesh);
    this.monitors.push({ id, panel, seed });
  }

  private buildPods(snap: OfficeSnapshot) {
    const envs = snap.environments.slice(0, 8);
    if (!envs.length) return;
    const colorOf = (e: Environment) => snap.config.team.find((a) => a.id === e.agentId)?.color ?? L.cool;
    const span = 7.1;
    const cols = envs.length <= 3 ? envs.length : Math.ceil(envs.length / 2);
    const step = span / cols;
    const size = Math.min(1.9, step * 0.8);
    envs.forEach((env, i) => {
      const cx = POD_X - 1.4 + step * ((i % cols) + 0.5);
      const cz = envs.length <= 3 ? POD_Z + 1.6 : POD_Z - 0.6 + Math.floor(i / cols) * 3.4;
      const color = colorOf(env);
      const b = new Builder();
      const s = size / 2;
      b.box(cx - s, 0.53, cz - s, size, 0.45, size, L.metalDark, 1.5);
      b.light(cx - s + 0.1, 0.98, cz - s + 0.1, size - 0.2, 0.06, size - 0.2, color, 1.5);
      b.box(cx - s, 3.25, cz - s, size, 0.35, size, L.metalDark, 1.6);
      b.light(cx - s + 0.15, 3.19, cz - s + 0.15, size - 0.3, 0.06, size - 0.3, color, 1.7);
      for (const [x, z] of [[-s, -s], [s - 0.12, -s], [-s, s - 0.12], [s - 0.12, s - 0.12]]) b.box(cx + x, 0.98, cz + z, 0.12, 2.3, 0.12, L.metal);
      b.pane(cx - s + 0.06, 1, cz - s + 0.06, size - 0.12, 2.2, size - 0.12, color);
      b.meshes(0.3).forEach((m) => this.live.add(m));
      const cube = new THREE.Mesh(new THREE.BoxGeometry(size * 0.42, size * 0.42, size * 0.42), new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(color).multiplyScalar(0.8) }));
      cube.position.set(cx, 2, cz);
      const light = new THREE.PointLight(color, 10 * Math.max(0.5, L.coolPower), 5, 1.6);
      light.position.set(cx, 2, cz + size * 0.8);
      this.live.add(cube, light, pool("floor", [cx, 0.56, cz + s], size * 2, size * 2.4, color, 0.7));
      const tag = new Panel("z", [cx, 4.08, cz], Math.max(size * 1.15, 2.28), 0.95, 13, 1.3);
      tag.paint((g, w, h) => {
        g.fillStyle = L.screen;
        g.fillRect(0, 0, w, h);
        g.fillStyle = color;
        g.font = FONT(11);
        g.textAlign = "center";
        g.textBaseline = "middle";
        const max = Math.floor((w - 1) / 7);
        g.fillText(env.name.slice(0, max), w / 2, h / 2 + 1);
      });
      this.live.add(tag.mesh);
      this.pods.push({ env, cube, color });
      this.hits.push({ kind: "env", id: env.name, box: new THREE.Box3(new THREE.Vector3(cx - s, 0.4, cz - s), new THREE.Vector3(cx + s, 4.4, cz + s)) });
    });
  }

  // ------------------------------------------------------------ the belt

  private readonly corner = BELT_X + 0.15;
  private readonly end = this.corner + (BELT_Z - POD_Z + 1.6);

  private beltPos(s: number): [number, number] {
    return s <= this.corner ? [s, BELT_Z + 0.05] : [BELT_X + 0.15, BELT_Z + 0.05 - (s - this.corner)];
  }

  private updateCubes(snap: OfficeSnapshot, dt: number) {
    const seen = new Set<number>();
    const waiting: Record<string, number> = {};
    for (const pr of snap.pullRequests) {
      if (pr.closed) continue;
      let c = this.cubes.get(pr.number);
      if (!c && pr.merged) continue;
      seen.add(pr.number);
      const bay = this.bays.find((b) => b.agentId === pr.authorId);
      const start = bay ? bay.x + bay.w / 2 : 2;
      const drop = Math.min(GATE.x - 2, start);
      if (!c) {
        const color = snap.config.team.find((a) => a.id === pr.authorId)?.color ?? L.cool;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.72), new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(color).multiplyScalar(0.75) }));
        const halo = pool("floor", [0, 0, 0], 2.8, 2.8, color, 0.9);
        this.live.add(mesh, halo);
        c = { pr, s: this.seen ? drop : pr.review === "passed" ? GATE.x + 3.4 : pr.review === "reviewing" ? GATE.x : drop, mesh, halo };
        this.cubes.set(pr.number, c);
      }
      c.pr = pr;
      const slot = pr.merged ? "m" : pr.review;
      const nth = (waiting[slot] = (waiting[slot] ?? -1) + 1);
      const goal = pr.merged ? this.end : pr.review === "passed" ? GATE.x + 3.4 + nth * 1.2 : pr.review === "reviewing" ? GATE.x : pr.review === "changes-requested" ? drop : GATE.x - 2.2 - nth * 1.2;
      const step = 2.6 * dt * useOffice.getState().speed;
      c.s += Math.max(-step, Math.min(step, goal - c.s));
      const [x, z] = this.beltPos(c.s);
      c.mesh.position.set(x, BH + 0.5, z);
      c.halo.position.set(x, BH + 0.07, z);
      if (pr.merged && c.s >= this.end - 0.01) seen.delete(pr.number);
    }
    this.dashes.forEach((m, i) => {
      const s = 1.4 + ((i * 1.55 + this.t * 0.9) % (this.end - 1.6));
      const [x, z] = this.beltPos(s);
      m.position.set(x, BH + 0.07, z);
      m.rotation.y = s > this.corner ? Math.PI / 2 : 0;
      m.visible = Math.abs(s - GATE.x) > 1.3;
    });
    this.seen = true;
    for (const [n, c] of this.cubes)
      if (!seen.has(n)) {
        this.live.remove(c.mesh, c.halo);
        this.cubes.delete(n);
      }
  }

  // ------------------------------------------------------------ frame

  private frame(dt: number) {
    const snap = useOffice.getState().snap;
    if (!snap) return;
    this.sync(snap);
    const still = this.reduced.matches;
    if (!still) this.t += dt;
    const k = still ? 1 : 1 - Math.exp(-6 * dt);
    this.at.lerp(this.to, k);
    this.zoom += (this.zoomTo - this.zoom) * k;
    this.aim();

    for (const a of snap.agents) {
      const p = this.phantoms.get(a.agentId);
      if (!p) continue;
      // Busy agents work at the screens and glance round; waiting ones turn to face you.
      const glance = Math.sin(this.t * 0.45 + p.p.color.charCodeAt(2)) > 0.1;
      const busy = a.state === "working" && !glance;
      p.p.update(this.t, p.lead ? (busy ? 0.15 : 0.7) : busy ? 2.5 : 0.75, a.state === "needs-input" ? 1.6 : a.state === "idle" ? -0.6 : 0);
    }
    this.updateCubes(snap, dt);
    this.pods.forEach((p, i) => {
      const env = snap.environments.find((e) => e.name === p.env.name);
      p.cube.rotation.y = this.t * (env?.status === "deploying" ? 3 : 0.5) + i;
      p.cube.position.y = 2 + Math.sin(this.t * 1.2 + i) * 0.14;
    });

    this.slow += dt;
    if (this.slow > 0.2) {
      this.slow = 0;
      this.drawScreens(snap);
    }
    this.r.render(this.scene, this.cam);
  }

  private drawScreens(snap: OfficeSnapshot) {
    const t = this.t;
    const states = new Map(snap.agents.map((a) => [a.agentId, a.state]));
    for (const m of this.monitors) m.panel.paint((g, w, h) => drawMonitor(g, w, h, states.get(m.id) ?? "idle", t, m.seed));
    for (const a of snap.config.team) {
      const st = states.get(a.id) ?? "idle";
      const f = this.phantoms.get(a.id);
      f?.sign?.paint((g, w, h) => {
        g.fillStyle = L.screen;
        g.fillRect(0, 0, w, h);
        const c = stateStyle[st].color;
        g.fillStyle = st === "needs-input" && Math.floor(t * 2.5) % 2 ? stateStyle[st].dim : c;
        g.fillRect(0, h - 2, w, 2);
        if (!f.lead) g.fillRect(0, 0, w, 1);
        g.fillStyle = "#ffffff";
        g.font = FONT(11);
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(a.name.toUpperCase().slice(0, Math.floor((w - 4) / 7)), w / 2, h / 2);
      });
    }
    if (this.plan) this.plan.paint((g, w, h) => drawPlan(g, w, h, snap));
    const reviewing = snap.pullRequests.some((p) => p.review === "reviewing" && !p.merged && !p.closed);
    this.gate?.paint((g, w, h) => {
      g.fillStyle = "#050912";
      g.fillRect(0, 0, w, h);
      if (reviewing) {
        g.fillStyle = L.warm;
        g.fillRect(Math.floor((t * 22) % w), 0, 3, h);
      } else {
        g.fillStyle = L.screenInk;
        for (let i = 0; i < 3; i++) g.fillRect(w / 2 - 7 + i * 6, h / 2 - 1, 2, 2);
      }
    });
    if (this.leds) {
      const c = new THREE.Color();
      const n = Math.max(3, snap.environments.length * 3);
      this.leds.rack.forEach((rack, i) => {
        const r = Math.abs(Math.sin((Math.floor(t * 3 + (i % 5)) + 1) * 12.99 + i * 78.23) * 43758.5) % 1;
        const on = r < (rack < n ? 0.62 : 0.12);
        c.set(!on ? "#141c30" : i % 7 === 0 ? L.warm : i % 3 === 0 ? "#3ddc84" : L.cool).multiplyScalar(on ? 1.7 : 1);
        this.leds?.mesh.setColorAt(i, c);
      });
      if (this.leds.mesh.instanceColor) this.leds.mesh.instanceColor.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------ pointer

  private pick(e: MouseEvent): Hit | null {
    const r = this.r.gl.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.cam);
    const at = new THREE.Vector3();
    let best: Hit | null = null;
    let near = Infinity;
    for (const h of this.hits)
      if (ray.ray.intersectBox(h.box, at)) {
        const d = at.distanceTo(ray.ray.origin);
        if (d < near) [best, near] = [h, d];
      }
    return best;
  }

  private input(el: HTMLElement) {
    let down: { x: number; y: number; drag: boolean } | null = null;
    const move = (e: PointerEvent) => {
      if (down) {
        const dx = e.clientX - down.x;
        const dy = e.clientY - down.y;
        if (!down.drag && Math.hypot(dx, dy) < 5) return;
        down = { x: e.clientX, y: e.clientY, drag: true };
        const u = (this.cam.right - this.cam.left) / el.clientWidth;
        // Screen right is (+x, -z); screen down is (+x, +z), foreshortened by half.
        const a = dx * u * Math.SQRT1_2;
        const b = dy * u * Math.SQRT2;
        this.to.x = Math.max(0, Math.min(W, this.to.x - a - b));
        this.to.z = Math.max(0, Math.min(D, this.to.z + a - b));
        this.at.copy(this.to);
        ui.setHover(null);
        return;
      }
      const h = this.pick(e);
      el.style.cursor = h ? "pointer" : "grab";
      ui.setHover(h ? { ...describe(h), x: e.clientX, y: e.clientY } : null);
    };
    const press = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY, drag: false };
      el.setPointerCapture(e.pointerId);
    };
    const up = (e: PointerEvent) => {
      const dragged = down?.drag;
      down = null;
      const h = dragged ? null : this.pick(e);
      if (!h) return;
      if (h.kind === "agent") ui.openAgent(h.id);
      else if (h.kind === "env") ui.openEnv(h.id);
      else if (h.kind === "plan") ui.openBoards(useUi.getState().planBoardId ?? undefined);
      else ui.openPrs();
    };
    let wheel = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      wheel += e.deltaY;
      if (Math.abs(wheel) < 60) return;
      this.zoomBy(wheel < 0 ? 1 : -1);
      wheel = 0;
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", press);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointerleave", () => ui.setHover(null));
    el.addEventListener("wheel", onWheel, { passive: false });
  }
}

function describe(h: Hit): { title: string; sub?: string } {
  const snap = useOffice.getState().snap;
  if (!snap) return { title: "" };
  if (h.kind === "agent") {
    const a = snap.config.team.find((x) => x.id === h.id);
    const st = snap.agents.find((x) => x.agentId === h.id);
    return { title: `${a?.name} · ${a?.role}`, sub: st ? stateStyle[st.state].label : undefined };
  }
  if (h.kind === "plan") return { title: "Plan wall", sub: `${snap.boards.length} boards` };
  if (h.kind === "prs") return { title: `${reviewToolLabel[snap.config.workflow.review.tool]} review gate`, sub: `${snap.pullRequests.filter((p) => !p.merged && !p.closed).length} open` };
  const env = snap.environments.find((e) => e.name === h.id);
  return { title: `Environment: ${h.id}`, sub: env ? `${env.status} · ${env.url}` : undefined };
}

// ---------------------------------------------------------------- screen contents

function drawMonitor(g: CanvasRenderingContext2D, w: number, h: number, state: AgentState, t: number, seed: number) {
  g.fillStyle = state === "needs-input" ? "#3b0a1e" : L.screen;
  g.fillRect(0, 0, w, h);
  if (state === "needs-input") {
    g.fillStyle = Math.floor(t * 2.5) % 2 ? "#ffffff" : stateStyle[state].color;
    g.fillRect(w / 2 - 1, 3, 2, h - 8);
    g.fillRect(w / 2 - 1, h - 4, 2, 2);
    return;
  }
  if (state === "idle") {
    g.fillStyle = L.cool;
    g.fillRect(2 + Math.abs(((t * 3 + seed * 5) % (2 * (w - 6))) - (w - 6)), 2 + Math.abs(((t * 2 + seed * 3) % (2 * (h - 6))) - (h - 6)), 2, 2);
    return;
  }
  const step = Math.floor(t * 2);
  const ink = state === "in-review" ? [stateStyle[state].color, L.screenInk] : state === "review-passed" ? [stateStyle[state].color, L.screenInk] : [L.cool, L.screenInk, "#ff8fb8", L.warm, "#6ce5b1"];
  g.fillStyle = L.cool;
  g.globalAlpha = 0.35;
  g.fillRect(0, 0, w, 2);
  g.globalAlpha = 1;
  for (let i = 0; i * 2 + 4 < h; i++) {
    const n = (step + i) * 7 + seed * 13;
    g.fillStyle = ink[n % ink.length];
    g.fillRect(2 + (n % 3) * 2, 3 + i * 2, 4 + ((n * 5) % Math.max(5, w - 11)), 1);
  }
}

const COLS: [string, (s: string) => boolean][] = [
  ["TODO", (s) => s === "todo" || s === "blocked"],
  ["WIP", (s) => s === "in-progress"],
  ["PR", (s) => s === "in-review"],
  ["DONE", (s) => s === "done"],
];

function drawPlan(g: CanvasRenderingContext2D, w: number, h: number, snap: OfficeSnapshot) {
  const id = useUi.getState().planBoardId ?? snap.boards.filter((b) => b.status === "active").sort((a, b) => a.order - b.order)[0]?.id;
  const tasks = snap.tasks.filter((x) => x.boardId === id);
  g.fillStyle = L.screen;
  g.fillRect(0, 0, w, h);
  g.textBaseline = "top";
  g.textAlign = "left";
  g.font = FONT(11);
  const heads = [reviewStyle.pending.color, stateStyle.working.color, stateStyle["in-review"].color, stateStyle["review-passed"].color];
  const cw = w / 4;
  COLS.forEach(([name, is], c) => {
    const x = Math.round(c * cw);
    g.fillStyle = heads[c];
    g.fillRect(x + 3, 13, cw - 6, 1);
    g.fillStyle = L.screenInk;
    g.fillText(name.slice(0, 4), x + 3, 1);
    const list = tasks.filter((k) => is(k.status));
    if (c === 3) list.reverse();
    list.slice(0, 6).forEach((k, i) => {
      const cx = x + 3 + (i % 2) * 14;
      const cy = 17 + Math.floor(i / 2) * 8;
      g.fillStyle = snap.config.team.find((a) => a.id === k.ownerId)?.color ?? "#e9edf8";
      g.fillRect(cx, cy, 12, 6);
      g.fillStyle = "rgba(5,9,18,0.55)";
      g.fillRect(cx + 2, cy + 2, 7, 1);
      g.fillRect(cx + 2, cy + 4, 4, 1);
    });
  });
}
