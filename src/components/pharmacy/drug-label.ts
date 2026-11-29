export function drugLabel(d: { name: string; strength: string | null }) {
  return [d.name, d.strength].filter(Boolean).join(" ");
}

/** Whole days from one YYYY-MM-DD date to another. */
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}
