// The fixed parts of the office: floors, walls, furniture, plants and lamps.
// x runs along the front-left edge, z along the right; the far corner is (0, 0).

import * as THREE from "three";
import { mulberry32 } from "../lib/random";
import { Builder, Panel, pool } from "./build";
import { look as L } from "./looks";

export const W = 27;
export const D = 21;
export const BAY_Z = 13.6;
export const BAY_D = 5.2;
export const BELT_Z = 20.4;
export const BELT_X = 25.4;
export const POD_X = 18.6;
export const POD_Z = 8.6;
export const BH = 0.95; // belt height
export const LEAD = { x: 8.6, z: 7.4 };
export const GATE = { x: 18.2, z: BELT_Z };

/** The PH4NT0M mark on a 12×12 grid: body rows with the eyes left open. */
const CREST: [number, number, number, number][] = [
  [4, 0, 4, 1], [2, 1, 8, 2], [1, 3, 10, 1], [1, 4, 2, 3], [5, 4, 2, 3], [9, 4, 2, 3], [1, 7, 10, 4],
  [2, 11, 1, 1], [5, 11, 2, 1], [9, 11, 1, 1],
];

export interface Bay {
  agentId: string;
  x: number;
  w: number;
}

export function plant(b: Builder, x: number, z: number, y: number, size: number, R: () => number, boxy = true) {
  if (boxy) {
    b.box(x - 0.42 * size, y, z - 0.42 * size, 0.84 * size, 0.7 * size, 0.84 * size, L.pot);
    b.box(x - 0.34 * size, y + 0.7 * size, z - 0.34 * size, 0.68 * size, 0.04, 0.68 * size, "#15121c");
  }
  const base = y + (boxy ? 0.72 : 0) * size;
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 * 2.6 + R();
    const tier = i / 22;
    const len = (0.95 - tier * 0.35) * size * (0.8 + R() * 0.4);
    const lift = 0.25 + tier * 0.95;
    const h = base + size * (0.12 + tier * 0.85);
    b.turned([x + Math.cos(a) * len * 0.42, h + Math.sin(lift) * len * 0.3, z + Math.sin(a) * len * 0.42], [len, 0.05 * size, 0.2 * size], [0, -a, lift], L.leaf[i % 5 === 0 ? 2 : i % 2]);
  }
}

export function chair(b: Builder, x: number, z: number, yaw: number) {
  const at = (dx: number, dz: number): [number, number] => [x + dx * Math.cos(yaw) + dz * Math.sin(yaw), z - dx * Math.sin(yaw) + dz * Math.cos(yaw)];
  b.turned([x, 0.62, z], [0.85, 0.16, 0.85], [0, yaw, 0], L.metalDark);
  const [bx, bz] = at(0, 0.44);
  b.turned([bx, 1.15, bz], [0.8, 0.95, 0.12], [0.08, yaw, 0], L.metalDark);
  b.box(x - 0.06, 0.15, z - 0.06, 0.12, 0.45, 0.12, L.metal);
  b.turned([x, 0.1, z], [0.9, 0.08, 0.12], [0, yaw, 0], L.metal);
  b.turned([x, 0.1, z], [0.12, 0.08, 0.9], [0, yaw, 0], L.metal);
}

export interface Room {
  group: THREE.Group;
  bays: Bay[];
}

export function buildRoom(agentIds: string[], rackCount: number, pods: number, sign: string): Room {
  const group = new THREE.Group();
  const b = new Builder();
  const R = mulberry32(7);
  const warm = (x: number, y: number, z: number, power: number, dist: number) => {
    const l = new THREE.PointLight(L.warm, power * L.warmPower, dist, 1.7);
    l.position.set(x, y, z);
    group.add(l);
  };
  const cool = (x: number, y: number, z: number, power: number, dist: number, c = L.cool) => {
    const l = new THREE.PointLight(c, power * L.coolPower, dist, 1.7);
    l.position.set(x, y, z);
    group.add(l);
  };
  const wash = (m: THREE.Mesh) => group.add(m);

  // ---------------------------------------------------------- plaza around the building
  b.box(-40, -2.3, -40, 110, 0.3, 110, L.ground);
  for (let x = -38; x < 68; x += 4) for (let z = -38; z < 68; z += 4) if ((x + z) % 8 === 0) b.box(x, -2.01, z, 4, 0.02, 4, L.groundLine);
  // slab, with a light strip tucked under the edge
  b.box(-0.6, -2, -0.6, W + 1.6, 1.8, D + 2, L.slab);
  b.box(-0.8, -0.25, -0.8, W + 2, 0.25, D + 2.4, L.trim);
  b.light(-0.6, -0.5, D + 1.4, W + 1.6, 0.2, 0.06, L.warm, 1.9);
  b.light(W + 1.0, -0.5, -0.6, 0.06, 0.2, D + 2, L.warm, 1.9);
  wash(pool("floor", [W / 2, -1.97, D + 2.4], W + 8, 5, L.warm, 0.35 * L.warmPower));
  wash(pool("floor", [W + 2.2, -1.97, D / 2], 5, D + 8, L.warm, 0.35 * L.warmPower));

  // floor tiles
  for (let x = 0; x < W; x += 1.5)
    for (let z = 0; z < D + 1; z += 1.5) {
      const s = R();
      b.box(x, -0.02, z, 1.47, 0.03, 1.47, s < 0.5 ? L.floor[0] : L.floor[1], 0.94 + R() * 0.12);
    }

  // ---------------------------------------------------------- back walls
  const H = 6.6;
  b.box(-0.7, 0, -0.7, 0.7, H, D - 6.9, L.wall);
  b.box(-0.7, 0, -0.7, W + 0.7, H, 0.7, L.wall);
  b.box(-0.85, H, -0.85, 1, 0.22, D - 6.6, L.trim);
  b.box(-0.85, H, -0.85, W + 1, 0.22, 1, L.trim);
  b.box(0, 0, 0, 0.1, 0.3, D - 7.6, L.wallDark);
  b.box(0, 0, 0, W, 0.3, 0.1, L.wallDark);
  for (let z = 1.2; z < D - 8; z += 2.1) b.box(0, 0.3, z, 0.05, H - 0.3, 0.07, L.wallDark);
  for (let x = 1.2; x < W; x += 2.1) b.box(x, 0.3, 0, 0.07, H - 0.3, 0.05, L.wallDark);
  // step down to a low glass parapet at the desks
  b.box(-0.7, 0, D - 7.6, 0.5, 0.5, 9.2, L.wallDark);
  b.pane(-0.5, 0.5, D - 7.6, 0.08, 1.5, 9, L.glass);
  b.box(-0.55, 2, D - 7.6, 0.16, 0.1, 9.1, L.metal);
  for (let z = D - 7.6; z <= D + 1.5; z += 3) b.box(-0.55, 0.5, z, 0.14, 1.5, 0.12, L.metal);

  // ---------------------------------------------------------- left wall: sign and plan wall
  b.box(0, 1.15, 2.6, 0.22, 3.2, 10.2, L.metalDark);
  b.light(0.2, 1.1, 2.6, 0.06, 0.06, 10.2, L.cool, 1.8);
  b.light(0.2, 4.34, 2.6, 0.06, 0.06, 10.2, L.cool, 1.8);
  b.box(0, 0.35, 2.4, 0.9, 0.5, 10.6, L.wallDark); // console under the screen
  b.light(0.9, 0.36, 2.5, 0.04, 0.07, 10.4, L.warm, 1.7);
  wash(pool("floor", [2.2, 0.03, 7.7], 4.2, 12, L.cool, 0.4 * L.coolPower));
  cool(2.4, 2.8, 7.7, 22, 9);
  const name = new Panel("x", [0.16, 5.5, 7.7], 9.6, 1.5, 16, 1.7);
  name.paint((g, w, h) => {
    g.fillStyle = "#ffffff";
    g.font = '22px "Departure Mono"';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(sign.toUpperCase(), w / 2, h / 2 + 1, w - 4);
  });
  group.add(name.mesh);
  wash(pool("x", [0.07, 5.5, 7.7], 12, 3.2, L.cool, 0.45 * L.coolPower));
  for (const z of [1.5, 13.0]) {
    b.light(0, 3.4, z - 0.12, 0.2, 0.7, 0.24, L.warm, 2.4);
    wash(pool("x", [0.06, 3.7, z], 2.6, 6, L.warm, 0.8 * L.warmPower));
  }

  // ---------------------------------------------------------- right wall: moon window, lounge
  b.box(1.5, 0.9, 0, 8.6, 4.7, 0.16, L.metalDark);
  b.box(1.3, 0.7, 0, 9, 0.2, 0.5, L.trim);
  const moon = new Panel("z", [5.8, 3.25, 0.2], 8.2, 4.3, 12, 1.15);
  moon.paint((g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, L.sky[0]);
    sky.addColorStop(1, L.sky[1]);
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const S = mulberry32(3);
    g.fillStyle = "#dfe9ff";
    const day = L.id === "daybreak";
    for (let i = 0; i < 46 && !day; i++) g.fillRect(Math.floor(S() * w), Math.floor(S() * h * 0.7), 1, 1);
    if (day) {
      g.fillStyle = "#ffffff";
      for (const [x, y, s] of [[0.1, 0.2, 14], [0.4, 0.34, 18], [0.8, 0.16, 12]]) {
        g.fillRect(Math.round(w * x), Math.round(h * y), s, 3);
        g.fillRect(Math.round(w * x) + 3, Math.round(h * y) - 2, s - 7, 2);
      }
    }
    g.beginPath();
    g.arc(w * 0.68, h * 0.36, 10, 0, 7);
    g.fillStyle = "#fff3d0";
    g.fill();
    g.fillStyle = "#e6d6ac";
    for (const [x, y, r] of day ? [] : [[-3, -2, 2], [3, 3, 2.5], [4, -4, 1.5]]) {
      g.beginPath();
      g.arc(w * 0.68 + x, h * 0.36 + y, r, 0, 7);
      g.fill();
    }
    // skyline
    for (let x = 0; x < w; ) {
      const bw = 5 + Math.floor(S() * 8);
      const bh = 8 + Math.floor(S() * 18);
      g.fillStyle = day ? "#7f93cc" : L.screen;
      g.fillRect(x, h - bh, bw, bh);
      g.fillStyle = day ? "#dfe8ff" : L.warm;
      for (let yy = h - bh + 2; yy < h - 1; yy += 3) for (let xx = x + 1; xx < x + bw - 1; xx += 2) if (S() < 0.32) g.fillRect(xx, yy, 1, 1);
      x += bw;
    }
    g.fillStyle = L.metalDark;
    for (const f of [0.25, 0.5, 0.75]) g.fillRect(Math.round(w * f) - 1, 0, 2, h);
    g.fillRect(0, Math.round(h * 0.72), w, 2);
  });
  group.add(moon.mesh);
  wash(pool("floor", [6, 0.03, 3], 10, 5.5, L.moon[0], 0.28));
  cool(5.8, 3, 2.4, 16, 8, L.moon[0]);

  // lounge: sofa, low table, lamp
  b.box(1.6, 0.15, 1.0, 5, 0.5, 1.6, L.sofa);
  b.box(1.6, 0.15, 0.8, 5, 1.25, 0.45, L.sofa, 0.82);
  b.box(1.35, 0.15, 0.8, 0.4, 0.95, 1.8, L.sofa, 0.82);
  b.box(6.45, 0.15, 0.8, 0.4, 0.95, 1.8, L.sofa, 0.82);
  b.box(1.85, 0.65, 1.3, 2.2, 0.16, 1.2, L.sofa, 1.2);
  b.box(4.15, 0.65, 1.3, 2.2, 0.16, 1.2, L.sofa, 1.2);
  b.turned([2.2, 1.0, 1.45], [0.7, 0.6, 0.2], [-0.3, 0.2, 0], L.warm);
  b.box(3.1, 0.5, 3.5, 2.1, 0.14, 1.1, L.wood);
  b.box(3.3, 0, 3.7, 0.12, 0.5, 0.7, L.metalDark);
  b.box(4.9, 0, 3.7, 0.12, 0.5, 0.7, L.metalDark);
  b.box(3.5, 0.64, 3.8, 0.5, 0.06, 0.4, "#e9edf8");
  b.box(8.1, 0, 1.2, 0.5, 0.08, 0.5, L.metalDark);
  b.box(8.3, 0, 1.4, 0.1, 2.5, 0.1, L.metal);
  b.light(8.0, 2.4, 1.1, 0.7, 0.6, 0.7, L.warm, 2.0);
  wash(pool("floor", [8.2, 0.035, 1.9], 5, 5, L.warm, 0.8 * L.warmPower));
  warm(8.35, 2.2, 1.9, 16, 7);

  // ---------------------------------------------------------- server room along the right wall
  const sx = 12;
  b.box(sx, 0, 0, W - sx, 0.18, 4.4, L.metalDark);
  b.light(sx, 0.05, 4.4, W - sx, 0.08, 0.05, L.cool, 1.8);
  for (let i = 0; i < 9; i++) {
    const x = sx + 0.6 + i * 1.55;
    if (x + 1.4 > W) break;
    const used = i < rackCount;
    b.box(x, 0.18, 0.15, 1.4, 4.6, 1.5, L.metalDark, 1.25);
    b.box(x + 0.1, 0.4, 1.6, 1.2, 4.2, 0.1, "#05080f");
    for (let k = 0; k < 13; k++) {
      b.box(x + 0.14, 0.5 + k * 0.31, 1.68, 1.12, 0.22, 0.05, L.metalDark, used ? 1.9 : 1.3);
    }
  }
  b.box(sx + 4, 5.0, 0.0, 6.2, 1.1, 0.22, L.metalDark);
  const srv = new Panel("z", [sx + 7.1, 5.55, 0.25], 6, 0.95, 16, 1.5);
  srv.paint((g, w, h) => {
    g.fillStyle = L.screenInk;
    g.font = '11px "Departure Mono"';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("SERVER ROOM", w / 2, h / 2 + 1);
  });
  group.add(srv.mesh);
  for (const x of [sx - 0.8, sx + 2.6, W - 2.4]) {
    b.light(x, 5.5, 0, 0.5, 0.24, 0.2, L.warm, 2.3);
    wash(pool("z", [x + 0.25, 4.9, 0.1], 3, 4.5, L.warm, 0.7 * L.warmPower));
  }
  // glass front
  b.pane(sx, 0.18, 4.35, 4.6, 3.1, 0.08, L.glass);
  b.pane(sx + 6.8, 0.18, 4.35, W - sx - 6.8, 3.1, 0.08, L.glass);
  b.pane(sx, 0.18, 0.2, 0.08, 3.1, 4.2, L.glass);
  for (const x of [sx, sx + 4.55, sx + 6.75, sx + 10.8, W - 0.1]) b.box(x, 0.1, 4.33, 0.11, 3.25, 0.13, L.metal);
  b.box(sx, 3.28, 4.33, W - sx, 0.1, 0.13, L.metal);
  b.box(sx, 3.28, 0.2, 0.12, 0.1, 4.2, L.metal);
  cool(sx + 4, 2.6, 3.2, 15, 7);
  cool(sx + 11, 2.6, 3.2, 15, 7);

  // ---------------------------------------------------------- lead desk on a rug
  const { x: lx, z: lz } = LEAD;
  for (let i = -18; i <= 18; i++) {
    const half = Math.sqrt(1 - (i / 18.5) ** 2) * 5;
    b.box(lx - half, 0.01, lz + i * 0.2, half * 2, 0.04, 0.2, L.rug[0]);
  }
  const crest = new Panel("floor", [lx, 0.07, lz], 10, 7.4, 12, 0.9, { soft: true });
  crest.paint((g, w, h) => {
    g.strokeStyle = L.cool;
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(w / 2, h / 2, w / 2 - 5, h / 2 - 5, 0, 0, 7);
    g.stroke();
  });
  group.add(crest.mesh);
  b.box(lx - 3, 0, lz - 0.95, 0.3, 1.05, 2.1, L.wood, 0.75);
  b.box(lx + 2.4, 0, lz - 0.95, 0.3, 1.05, 2.1, L.wood, 0.75);
  b.box(lx - 2.9, 0.15, lz + 0.75, 5.5, 0.9, 0.12, L.wood, 0.8);
  b.box(lx - 3.2, 1.05, lz - 1.15, 6.1, 0.16, 2.5, L.wood, 1.25);
  b.box(lx - 2.5, 1.21, lz + 0.2, 0.8, 0.22, 0.6, L.warm, 0.8);
  b.box(lx + 1.8, 1.21, lz + 0.3, 0.6, 0.03, 0.8, "#e9edf8");
  b.turned([lx + 1.2, 1.23, lz + 0.8], [0.6, 0.03, 0.75], [0, 0.4, 0], "#d5dcf0");
  b.box(lx + 2.35, 1.21, lz - 0.9, 0.2, 0.28, 0.2, "#f1f4ff");
  b.box(lx - 2.75, 1.21, lz - 0.85, 0.35, 0.06, 0.35, L.metalDark);
  b.box(lx - 2.62, 1.21, lz - 0.72, 0.08, 0.85, 0.08, L.metal);
  b.light(lx - 2.85, 2.0, lz - 0.85, 0.55, 0.16, 0.35, L.warm, 2.2);
  warm(lx - 1, 3.4, lz + 1.2, 26, 9);
  wash(pool("floor", [lx, 0.06, lz + 0.6], 9, 7, L.warm, 0.5 * L.warmPower));
  chair(b, lx - 4.1, lz + 0.6, -1.3);
  chair(b, lx + 3.7, lz - 0.2, 1.4);

  // ---------------------------------------------------------- desk bays
  const n = Math.max(1, agentIds.length);
  const bw = Math.min(6.2, 16.4 / n);
  const x0 = 0.5;
  const bays: Bay[] = agentIds.map((agentId, i) => ({ agentId, x: x0 + i * bw, w: bw }));
  for (const bay of bays) {
    const { x, w } = bay;
    const z = BAY_Z;
    b.box(x, 0, z, w, 1.5, 0.16, L.wall, 1.1);
    b.box(x, 1.5, z, w, 0.08, 0.2, L.trim);
    b.box(x, 0, z, 0.16, 1.5, BAY_D, L.wall, 1.1);
    b.box(x, 1.5, z, 0.2, 0.08, BAY_D, L.trim);
    b.pane(x + 0.05, 1.58, z + 0.05, w, 0.95, 0.07, L.glass);
    b.pane(x + 0.05, 1.58, z + 0.05, 0.07, 0.95, BAY_D, L.glass);
    b.box(x, 2.5, z, w, 0.07, 0.14, L.metal);
    b.box(x, 2.5, z, 0.14, 0.07, BAY_D, L.metal);
    b.box(x, 0, z + BAY_D - 0.1, 0.18, 2.55, 0.18, L.metal);
    // warm uplight on the partition
    b.light(x + 0.17, 1.15, z + 2.9, 0.1, 0.24, 0.5, L.warm, 2.3);
    wash(pool("x", [x + 0.2, 0.9, z + 3.15], 2.2, 2, L.warm, 0.8 * L.warmPower));
    wash(pool("floor", [x + 1.2, 0.035, z + 3.2], 4, 4, L.warm, 0.5 * L.warmPower));
    // desk and drawers
    b.box(x + 0.7, 0.92, z + 0.35, w - 1.2, 0.12, 1.5, L.trim, 1.35);
    b.box(x + 0.8, 0, z + 0.45, 0.9, 0.92, 1.3, L.metal, 1.1);
    for (const y of [0.3, 0.6]) b.box(x + 0.9, y, z + 1.75, 0.7, 0.05, 0.04, L.metalDark);
    b.box(x + w - 0.7, 0, z + 0.5, 0.12, 0.92, 1.2, L.metal);
    b.box(x + 0.95, 1.04, z + 1.2, 0.22, 0.26, 0.22, "#eef2ff");
    b.box(x + w / 2 - 0.45, 1.04, z + 1.25, 1.1, 0.05, 0.38, L.metalDark);
    b.box(x + w / 2 + 0.1 - 0.9, 1.04, z + 0.75, 0.5, 0.1, 0.3, L.metalDark);
    b.box(x + w / 2 + 0.7, 1.04, z + 0.75, 0.5, 0.1, 0.3, L.metalDark);
    if (w > 3.6) plant(b, x + w - 0.75, z + 3.9, 0, 0.72, R);
  }
  const bx1 = x0 + n * bw;
  b.box(bx1, 0, BAY_Z, 0.16, 1.5, BAY_D, L.wall, 1.1);
  b.box(bx1, 1.5, BAY_Z, 0.2, 0.08, BAY_D, L.trim);
  b.pane(bx1 + 0.05, 1.58, BAY_Z, 0.07, 0.95, BAY_D, L.glass);
  b.box(bx1, 2.5, BAY_Z, 0.14, 0.07, BAY_D, L.metal);
  b.box(bx1, 0, BAY_Z + BAY_D - 0.1, 0.18, 2.55, 0.18, L.metal);
  warm(x0 + bw * n * 0.28, 2.6, BAY_Z + 3.4, 13, 8);
  warm(x0 + bw * n * 0.78, 2.6, BAY_Z + 3.4, 13, 8);

  // ---------------------------------------------------------- phantom crest in the open floor
  const mark = new Panel("floor", [15.1, 0.04, 14.6], 3.6, 3.6, 10, 1.1, { soft: true, opacity: 0.85 });
  mark.paint((g, w) => {
    g.fillStyle = L.warm;
    const u = w / 12;
    for (const [x, y, ww, hh] of CREST) g.fillRect(x * u, y * u, ww * u, hh * u);
  });
  group.add(mark.mesh);

  // ---------------------------------------------------------- pod platform
  const pw = pods > 0 ? W - POD_X + 0.4 : 0;
  if (pods > 0) {
    b.box(POD_X - 1.6, 0, POD_Z - 3, pw - 0.6, 0.45, 8.2, L.metalDark, 1.3);
    b.box(POD_X - 1.7, 0.45, POD_Z - 3.1, pw - 0.4, 0.08, 8.4, L.metal);
    b.light(POD_X - 1.6, 0.1, POD_Z + 5.2, pw - 0.6, 0.08, 0.05, L.cool, 1.9);
    b.box(POD_X - 2.3, 0, POD_Z + 0.2, 0.6, 0.24, 2.2, L.metal);
  }

  // ---------------------------------------------------------- the pipeline around the edge
  const bz = BELT_Z;
  b.box(0.8, 0, bz - 0.7, BELT_X + 0.1, BH, 1.5, L.metalDark, 1.15);
  b.box(BELT_X - 0.6, 0, POD_Z - 2.6, 1.5, BH, bz - POD_Z + 2.8, L.metalDark, 1.15);
  b.box(0.9, BH, bz - 0.45, BELT_X - 0.1, 0.05, 1, "#070a14");
  b.box(BELT_X - 0.35, BH, POD_Z - 2.5, 1, 0.05, bz - POD_Z + 2.9, "#070a14");
  for (const [x, z, w, d] of [[0.8, bz - 0.7, BELT_X + 0.1 - 1.4, 0.14], [0.8, bz + 0.66, BELT_X + 0.1, 0.14], [BELT_X - 0.6, POD_Z - 2.6, 0.14, bz - POD_Z + 2], [BELT_X + 0.78, POD_Z - 2.6, 0.14, bz - POD_Z + 3.4]]) b.box(x, BH, z, w, 0.14, d, L.metal);
  b.light(0.8, 0.02, bz + 0.81, BELT_X + 0.15, 0.1, 0.05, L.warm, 2.4);
  b.light(BELT_X + 0.93, 0.02, POD_Z - 2.6, 0.05, 0.1, bz - POD_Z + 3.4, L.warm, 2.4);
  wash(pool("floor", [12.5, 0.035, bz + 1.3], 28, 2.4, L.warm, 0.8 * L.warmPower));
  b.box(0.3, 0, bz - 0.9, 0.9, 1.3, 1.9, L.metal, 0.9);
  b.light(0.5, 1.3, bz - 0.6, 0.5, 0.06, 1.3, L.cool, 1.6);

  // review gate
  const gx = GATE.x;
  b.box(gx - 1.3, 0, bz - 1.2, 0.5, 2.3, 2.5, L.metal, 0.95);
  b.box(gx + 0.9, 0, bz - 1.2, 0.5, 2.3, 2.5, L.metal, 0.95);
  b.box(gx - 1.3, 2.1, bz - 1.2, 2.7, 0.75, 2.5, L.metal, 1.05);
  b.box(gx - 1.05, 2.85, bz - 0.9, 2.2, 0.12, 1.9, L.metalDark, 1.4);
  b.box(gx - 1.15, 2.2, bz + 1.28, 2.4, 0.56, 0.05, "#070a14");

  // ---------------------------------------------------------- plants and bits
  plant(b, 11, 0.95, 0, 1.25, R);
  plant(b, 1.0, 13.1, 0, 0.9, R);
  plant(b, 1.2, 1.4 - 0.4, 0, 0.01, R);
  plant(b, 10.6, 4.2, 0, 0.95, R);
  plant(b, W - 1, 5.6, 0, 0.8, R);
  plant(b, 15.6, 10.2, 0, 1.0, R);
  for (const z of [0.6, 12]) plant(b, -0.4, z, 6.7, 0.75, R);
  for (const x of [10.9, 24]) plant(b, x, -0.4, 6.7, 0.75, R);
  // outside, down on the plaza
  for (const [x, z, s] of [[-4, 8, 1.5], [-3.6, 15.5, 1.7], [-3.2, 22, 1.4], [4, D + 5.2, 1.5], [12, D + 5.6, 1.3], [30.6, 12, 1.4], [31, 4, 1.6], [22, -4.5, 1.8], [10, -5, 1.8], [30, D + 3.4, 1.5]] as const) plant(b, x, z, -2, s, R);
  // steps down from the front-right edge
  for (let i = 0; i < 5; i++) {
    b.box(W + 1 + i * 0.7, -2, 14.6, 0.7, 1.75 - i * 0.36, 3.6, L.slab, 1.25);
    b.light(W + 1.68 + i * 0.7, -0.4 - i * 0.36, 14.7, 0.04, 0.09, 3.4, L.warm, 2.2);
  }
  // lanterns on the plaza
  for (const [x, z] of [[-2.2, 11.5], [-2.2, 19], [8, D + 3.6], [18, D + 3.6], [W + 3.2, 8], [27.5, D + 4.5]]) {
    b.box(x - 0.15, -2, z - 0.15, 0.3, 0.5, 0.3, L.metalDark);
    b.light(x - 0.14, -1.5, z - 0.14, 0.28, 0.3, 0.28, L.warm, 2.6);
    wash(pool("floor", [x, -1.96, z], 5, 5, L.warm, 0.6 * L.warmPower));
  }

  b.meshes(L.id === "daybreak" ? 0.1 : 0.12).forEach((m) => group.add(m));
  return { group, bays };
}
