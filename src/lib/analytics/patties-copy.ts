/** Texts of the Medallones block (spec 2026-11-17-medallones). Pure. */

export function pattiesTotalText(n: number): string {
  return `${n.toLocaleString("es-AR")} ${n === 1 ? "medallón" : "medallones"}`;
}

const NAMES: Record<number, string> = { 1: "Simple", 2: "Doble", 3: "Triple", 4: "Cuádruple", 5: "Quíntuple" };

/** "Simple", "Doble", … "Quíntuple"; from 6 on, "6 medallones". */
export function pattiesLevelName(level: number): string {
  return NAMES[level] ?? `${level} medallones`;
}

/** "Simple: 412 u · Doble: 301 u · Triple: 90 u", by level, omitting empty levels. */
export function pattiesBreakdownText(byLevel: Partial<Record<number, number>>): string {
  const parts = Object.entries(byLevel)
    .map(([k, n]) => [Number(k), n ?? 0] as const)
    .filter(([, n]) => n > 0)
    .sort(([a], [b]) => a - b)
    .map(([k, n]) => `${pattiesLevelName(k)}: ${n.toLocaleString("es-AR")} u`);
  return parts.length === 0 ? "Sin hamburguesas en este período" : parts.join(" · ");
}
