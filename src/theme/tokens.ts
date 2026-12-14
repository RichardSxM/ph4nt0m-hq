import type { AgentState, ReviewState } from "../data/types";

// PICO-8-flavoured "cozy management game" palette. Shared by the office and the HUD.
export const colors = {
  ink: "#0a1230",
  cream: "#e8effc",
  cream2: "#f0dfc2",
  cream3: "#e2cba6",
  muted: "#93a6cf",
  navy: "#0f1d45",
  navy2: "#0a1430",
  blue: "#4c9dff",
  red: "#ff5470",
  orange: "#ff9d3d",
  green: "#3ddc84",
  lav: "#8d9ac4",
  yellow: "#ffc53d",
  pink: "#ff8fb8",
  grass: "#070c1c",
  white: "#e8effc",
} as const;

export interface StateStyle {
  label: string;
  color: string;
  dim: string;
}

export const stateStyle: Record<AgentState, StateStyle> = {
  working: { label: "Working", color: colors.blue, dim: "#1d6fb8" },
  "needs-input": { label: "Needs input", color: colors.red, dim: "#7e0f33" },
  "in-review": { label: "In review", color: colors.orange, dim: "#a86a00" },
  "review-passed": { label: "Review passed", color: colors.green, dim: "#00873a" },
  idle: { label: "Idle", color: colors.lav, dim: "#5a5170" },
};

export const reviewStyle: Record<ReviewState, StateStyle> = {
  pending: { label: "Queued", color: colors.lav, dim: "#5a5170" },
  reviewing: { label: "Reviewing", color: colors.orange, dim: "#a86a00" },
  "changes-requested": { label: "Changes", color: colors.red, dim: "#7e0f33" },
  passed: { label: "Passed", color: colors.green, dim: "#00873a" },
};

/** Phantom colours offered for new agents, in order. */
export const agentPalette = [
  "#ff77a8", // pink
  "#29adff", // blue
  "#ffd23a", // yellow
  "#00e436", // green
  "#ff8a3d", // orange
  "#a98bff", // violet
  "#3ee0d0", // teal
  "#ff5c5c", // coral
  "#c2c3c7", // silver
  "#b0e04a", // lime
  "#f0a6ff", // lilac
  "#6fa8ff", // periwinkle
] as const;

/** Lighter / darker variants of an agent colour for sprite shading. */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => {
    const out = amount >= 0 ? v + (255 - v) * amount : v * (1 + amount);
    return Math.max(0, Math.min(255, Math.round(out)));
  };
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}
