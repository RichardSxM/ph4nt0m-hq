// Colour schemes for the isometric office. Each one lights the same room differently.

export type LookId = "nightshift" | "ghostlight" | "daybreak";

export interface Look {
  id: LookId;
  label: string;
  bg: string;
  ground: string;
  groundLine: string;
  slab: string;
  floor: [string, string];
  wall: string;
  wallDark: string;
  trim: string;
  metal: string;
  metalDark: string;
  wood: string;
  rug: [string, string];
  sofa: string;
  leaf: [string, string, string];
  pot: string;
  screen: string;
  screenInk: string;
  warm: string; // strip lights, lamps
  cool: string; // screens, glass
  glass: string;
  sky: [string, string];
  hemi: [string, string, number];
  moon: [string, number];
  warmPower: number;
  coolPower: number;
  exposure: number;
  bloom: number;
  edgeLight: number;
}

const nightshift: Look = {
  id: "nightshift", label: "Night shift",
  bg: "#070c1c", ground: "#0f1730", groundLine: "#121b37", slab: "#1a2444",
  floor: ["#39425e", "#333b56"], wall: "#2b3658", wallDark: "#1c2542", trim: "#46557f",
  metal: "#56648c", metalDark: "#1a2138", wood: "#a5682f", rug: ["#27305a", "#1f274b"], sofa: "#3a4570",
  leaf: ["#2f7d4f", "#225f45", "#58a85a"], pot: "#232c4a",
  screen: "#071433", screenInk: "#9cc8ff", warm: "#ffb43c", cool: "#2f7dff", glass: "#5fa8ff",
  sky: ["#0a1640", "#23408c"], hemi: ["#7d9cff", "#1a2040", 1.15], moon: ["#9db8ff", 1.5],
  warmPower: 1, coolPower: 1, exposure: 1.15, bloom: 0.85, edgeLight: 0.5,
};

const ghostlight: Look = {
  ...nightshift, id: "ghostlight", label: "Ghostlight",
  bg: "#04100f", ground: "#0a1c1b", groundLine: "#0c2120", slab: "#14302f",
  floor: ["#31504c", "#2b4844"], wall: "#234441", wallDark: "#15302f", trim: "#3f6b64",
  metal: "#527a74", metalDark: "#10211f", wood: "#8a5a3c", rug: ["#1c3f3d", "#163432"], sofa: "#2f5a58",
  leaf: ["#3f8f57", "#2a6a48", "#79bf62"], pot: "#1a3331",
  screen: "#03201c", screenInk: "#a4ffdd", warm: "#ff9e57", cool: "#1fe0ac", glass: "#62f0cb",
  sky: ["#052421", "#12685c"], hemi: ["#74e3cc", "#10302c", 1.05], moon: ["#9dffe4", 1.35],
  warmPower: 0.9, coolPower: 1.1,
};

const daybreak: Look = {
  ...nightshift, id: "daybreak", label: "Daybreak",
  bg: "#b9c6e6", ground: "#aab9dd", groundLine: "#a3b3d9", slab: "#8d9cc8",
  floor: ["#d9d6de", "#cfccd8"], wall: "#b4bfe0", wallDark: "#8f9dca", trim: "#eef1fb",
  metal: "#a9b4d3", metalDark: "#4a557d", wood: "#c98a4b", rug: ["#6f7fbd", "#6272b0"], sofa: "#5f70ad",
  leaf: ["#3f9a5c", "#2f7a50", "#7cc46a"], pot: "#f0eef5",
  screen: "#12275c", screenInk: "#cfe3ff", warm: "#ffb04a", cool: "#4d8dff", glass: "#8fc0ff",
  sky: ["#8fb6ff", "#ffd9b5"], hemi: ["#ffffff", "#a9b3d6", 2.1], moon: ["#ffe0b8", 2.3],
  warmPower: 0.28, coolPower: 0.3, exposure: 0.95, bloom: 0.25, edgeLight: 0.3,
};

export const LOOKS: Record<LookId, Look> = { nightshift, ghostlight, daybreak };

export const LOOK_CHOICES: { id: LookId; hint: string }[] = [
  { id: "nightshift", hint: "Navy and gold, after dark" },
  { id: "ghostlight", hint: "Teal and mint, with warm lamps" },
  { id: "daybreak", hint: "Bright daytime office" },
];

const DEFAULT_LOOK: LookId = "nightshift";
const KEY = "ph4nt0m-hq.look";
/** Fired on window after the look changes, so the office can be rebuilt in it. */
export const LOOK_EVENT = "ph4nt0m-hq:look";

const isLook = (v: string | null): v is LookId => v !== null && Object.hasOwn(LOOKS, v);

/** `?look=` in the address wins (handy for previews), then the saved choice. */
function pick(): LookId {
  const q = new URLSearchParams(window.location.search).get("look");
  if (isLook(q)) return q;
  try {
    const saved = localStorage.getItem(KEY);
    if (isLook(saved)) return saved;
  } catch {
    /* private window: use the default */
  }
  return DEFAULT_LOOK;
}

/** The look in use. A live binding: read it when building the scene, don't copy it at import time. */
export let look: Look = LOOKS[pick()];
// The panels follow the room (tokens in index.css).
document.documentElement.dataset.look = look.id;

/** Switches the office and the panels. Saved per browser, because it's a personal choice, not a team setting. */
export function setLook(id: LookId) {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* private window: still applies until reload */
  }
  const url = new URL(window.location.href);
  if (url.searchParams.has("look")) {
    url.searchParams.delete("look"); // or it would override the saved choice on reload
    window.history.replaceState(window.history.state, "", url);
  }
  if (id === look.id) return;
  look = LOOKS[id];
  document.documentElement.dataset.look = id;
  window.dispatchEvent(new CustomEvent<LookId>(LOOK_EVENT, { detail: id }));
}
