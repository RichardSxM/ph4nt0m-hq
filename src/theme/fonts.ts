// UI font styles for panels, drawers, settings and agent terminals. The office
// canvas keeps its pixel font. Saved per browser, not in .ph4nt0m-hq/config.json,
// because it's a personal choice, not a team setting.

export type FontStyle = "pixel" | "clean" | "mono";

export const FONT_STYLES: { id: FontStyle; label: string; hint: string }[] = [
  { id: "pixel", label: "Pixel", hint: "Departure Mono, the HQ look" },
  { id: "clean", label: "Clean", hint: "Inter, easiest to read" },
  { id: "mono", label: "Mono", hint: "JetBrains Mono, like a terminal" },
];

const KEY = "ph4nt0m-hq.font";
export const FONT_EVENT = "ph4nt0m-hq:font";

/** Terminals need a monospace font: Pixel uses Departure Mono, Clean and Mono use JetBrains Mono. */
export function terminalFont(font: FontStyle) {
  return font === "pixel"
    ? { family: '"Departure Mono", ui-monospace, Menlo, monospace', size: 13, lineHeight: 1.2, load: '13px "Departure Mono"' }
    : { family: '"JetBrains Mono", ui-monospace, Menlo, monospace', size: 13, lineHeight: 1.2, load: '13px "JetBrains Mono"' };
}

export function savedFont(): FontStyle {
  try {
    const v = localStorage.getItem(KEY);
    return FONT_STYLES.some((f) => f.id === v) ? (v as FontStyle) : "pixel";
  } catch {
    return "pixel";
  }
}

export function applyFont(font: FontStyle) {
  if (font === "pixel") delete document.documentElement.dataset.font;
  else document.documentElement.dataset.font = font;
}

export function setFont(font: FontStyle) {
  applyFont(font);
  window.dispatchEvent(new CustomEvent(FONT_EVENT, { detail: font }));
  try {
    localStorage.setItem(KEY, font);
  } catch {
    /* private window: still applies until reload */
  }
}
