// The small 16×16 phantom portrait used in the panels. Matches the office phantoms:
// dome head, tall eyes, wavy hem, and a crown for the lead.

import { shade } from "../theme/tokens";

const CROWN = ["...G..GG..G...", "...GGGGGGGG..."];
const BARE = ["..............", ".....kkkk....."];
const BODY = [
  "...kkhhBBkk...", "..khhBBBBBBk..", "..khBBBBBBBk..", ".kBBEWBBEWBBk.", ".kBBEEBBEEBBk.", ".kBBEEBBEEBBk.",
  ".kBBBBEEBBBBk.", "kBBBBBBBBBBBbk", "kBBBBBBBBBBBbk", "kBBBBBBBBBBbbk", "kBBkbBBbkBBbbk", ".kk.kkkk.kkkk.",
];

/** Paints the portrait on a 16×16 canvas context. */
export function drawPhantom(g: CanvasRenderingContext2D, color: string, lead: boolean) {
  const ink = "#0a1230";
  const pal: Record<string, string> = { k: ink, E: ink, W: "#ffffff", G: "#ffc53d", B: color, b: shade(color, -0.3), h: shade(color, 0.5) };
  g.clearRect(0, 0, 16, 16);
  [...(lead ? CROWN : BARE), ...BODY].forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (!pal[ch]) return;
      g.fillStyle = pal[ch];
      g.fillRect(x + 1, y + 1, 1, 1);
    }),
  );
}
