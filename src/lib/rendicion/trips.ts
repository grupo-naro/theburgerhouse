import { cashPortion } from "@/domain/cash-due";
import type { CadetTrip } from "@/lib/settlements/trips";
import { formatMoney } from "./shortage";

/** Pure helpers of «Viajes del cadete» (safe on the client). Buenos Aires is a fixed UTC-3. */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** `?dia=` -> that date when it is a real day not after today; anything else -> today. */
export function parseTripDay(raw: string | string[] | undefined, today: string): string {
  if (typeof raw !== "string" || !DATE_RE.test(raw)) return today;
  const real = new Date(`${raw}T12:00:00Z`);
  if (Number.isNaN(real.getTime()) || real.toISOString().slice(0, 10) !== raw) return today;
  return raw > today ? today : raw;
}

export function tripPaymentLabel(t: CadetTrip): string {
  if (t.paymentMethod === "transfer") return "Transferencia";
  if (t.transferAmount != null) return `Transferencia ${formatMoney(t.transferAmount)} + efectivo ${formatMoney(cashPortion(t))}`;
  return `Efectivo ${formatMoney(cashPortion(t))}`;
}

export type TripsSummary = { count: number; delivered: number; inRoute: number; cashCollected: number };

export function tripsSummary(trips: CadetTrip[]): TripsSummary {
  let delivered = 0;
  let cashCollected = 0;
  for (const t of trips) {
    if (t.status !== "entregado") continue;
    delivered++;
    if (t.paymentMethod === "cash") cashCollected += cashPortion(t);
  }
  return { count: trips.length, delivered, inRoute: trips.length - delivered, cashCollected };
}

export function tripAddress(t: Pick<CadetTrip, "address" | "crossStreets">): string {
  if (!t.address) return "Sin dirección";
  return t.crossStreets ? `${t.address} (entre ${t.crossStreets})` : t.address;
}

const BA_OFFSET_MS = 3 * 3_600_000;

/** "21:34" in Buenos Aires; "—" when there is no time. */
export function tripTime(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(Date.parse(iso) - BA_OFFSET_MS);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toISOString().slice(11, 16);
}
