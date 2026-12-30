import { parseShift, type Shift } from "@/lib/analytics/shift";

/** Historial filters (spec 2026-12-29-historial). Pure: the URL is the source of truth. */

/** venta = counter sale; retiro / envio = app orders for takeaway / delivery. */
export type HistoryChannel = "venta" | "retiro" | "envio";

export type HistoryFilters = { from: string; to: string; shift: Shift | null; channel: HistoryChannel | null; q: string };

export const HISTORY_MAX_DAYS = 92;
const Q_MAX = 60;
const DAY_MS = 86_400_000;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const CHANNELS: readonly HistoryChannel[] = ["venta", "retiro", "envio"];

/** `YYYY-MM-DD` -> UTC-midnight ms, or null when it is not a real calendar date. */
function dayMs(s: string | undefined): number | null {
  const m = s ? DATE_RE.exec(s) : null;
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(y, mo - 1, d);
  const back = new Date(ms);
  return back.getUTCFullYear() === y && back.getUTCMonth() === mo - 1 && back.getUTCDate() === d ? ms : null;
}

export function parseHistoryFilters(sp: Record<string, string | undefined>, today: string): HistoryFilters {
  const from = dayMs(sp.desde);
  const to = dayMs(sp.hasta);
  const valid = from !== null && to !== null && to >= from && (to - from) / DAY_MS + 1 <= HISTORY_MAX_DAYS;
  const channel = CHANNELS.includes(sp.canal as HistoryChannel) ? (sp.canal as HistoryChannel) : null;
  return {
    from: valid ? (sp.desde as string) : today,
    to: valid ? (sp.hasta as string) : today,
    shift: parseShift(sp.t),
    channel,
    q: (sp.q ?? "").trim().slice(0, Q_MAX),
  };
}
