/** Default agent names. */
export const LEAD_NAME = "Vesper";
export const WORKER_NAMES = ["Echo", "Haze", "Wisp", "Shade", "Umbra", "Ember", "Static", "Mist", "Rune", "Drift", "Hollow"];

/** The first default worker name nobody on the team uses yet. */
export function nextAgentName(taken: string[]): string {
  const used = new Set(taken.map((n) => n.trim().toLowerCase()));
  return WORKER_NAMES.find((n) => !used.has(n.toLowerCase())) ?? `Agent ${taken.length + 1}`;
}

/** The sign on the office wall fits 19 small pixel letters (10 big ones). */
export const OFFICE_NAME_MAX = 19;
export const DEFAULT_OFFICE_NAME = "PH4NT0M HQ";

export function officeSign(name?: string): string {
  return (name ?? "").trim().slice(0, OFFICE_NAME_MAX) || DEFAULT_OFFICE_NAME;
}
