import { cutoffMinutes, DEFAULT_BUSINESS_DAY_CUTOFF } from "@/db/order-number";
import { DEFAULT_SHIFT_CHANGE } from "@/lib/settings/shift-default";

/**
 * The two shifts of a business day (spec 2026-12-29): turno mañana from the day cutoff (06:00) until «Cambio de turno»
 * (Ajustes, default 17:00); turno tarde from there until the next cutoff (after midnight still counts as tarde).
 * An order's shift comes from its creation time in Buenos Aires.
 */
export type Shift = "manana" | "tarde";

export const SHIFT_LABEL: Record<Shift, string> = { manana: "Turno mañana", tarde: "Turno tarde" };

/** Where the day splits: the business-day cutoff and the shift change, both "HH:MM". */
export type ShiftClock = { cutoff: string; change: string };

/** A shift filter for the analytics queries: null = both shifts. */
export type ShiftScope = ShiftClock & { shift: Shift | null };

export function parseShift(raw: string | undefined): Shift | null {
  return raw === "manana" || raw === "tarde" ? raw : null;
}

export const minutes = (hhmm: string, fallback: string) => cutoffMinutes(hhmm) ?? (cutoffMinutes(fallback) as number);

/** Morning length in minutes (change − cutoff, wrapped to a day). */
export const morningLength = (c: ShiftClock) => (minutes(c.change, DEFAULT_SHIFT_CHANGE) - minutes(c.cutoff, DEFAULT_BUSINESS_DAY_CUTOFF) + 1440) % 1440;

/** The shift of a local (Buenos Aires) time of day, in minutes since 00:00. */
export function shiftOf(localMinutes: number, cutoff: string, change: string): Shift {
  const sinceCutoff = (localMinutes - minutes(cutoff, DEFAULT_BUSINESS_DAY_CUTOFF) + 1440) % 1440;
  return sinceCutoff < morningLength({ cutoff, change }) ? "manana" : "tarde";
}
