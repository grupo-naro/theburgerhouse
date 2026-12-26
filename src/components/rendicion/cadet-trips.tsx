import Link from "next/link";
import { formatMoney } from "@/lib/rendicion/shortage";
import { tripAddress, tripPaymentLabel, tripsSummary, tripTime } from "@/lib/rendicion/trips";
import type { CadetTrip } from "@/lib/settlements/trips";
import { friendlyDay, shiftDate } from "@/lib/stock/closing-dates";

type Props = { cadetId: number; trips: CadetTrip[]; day: string; today: string };

const plural = (n: number) => `${n} ${n === 1 ? "viaje" : "viajes"}`;
const dayHref = (cadetId: number, day: string) => `/delivery/rendicion?cadet=${cadetId}&dia=${day}`;

/** «Viajes del día»: every order the cadet took that business day (cash and transfer), to look back later. */
export function CadetTrips({ cadetId, trips, day, today }: Props) {
  const summary = tripsSummary(trips);
  const isToday = day === today;
  const prev = shiftDate(day, 1);
  const next = shiftDate(day, -1);
  return (
    <section data-testid="trips" data-day={day} aria-labelledby="trips-h" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="trips-h" className="font-display text-xl font-extrabold">
          Viajes {isToday ? "de hoy" : `del ${friendlyDay(day, today)}`}
        </h2>
        <form action="/delivery/rendicion" method="get" className="flex items-center gap-2">
          <input type="hidden" name="cadet" value={cadetId} />
          <label className="sr-only" htmlFor="trips-day">
            Elegir día
          </label>
          <input
            id="trips-day"
            data-testid="trips-day-input"
            type="date"
            name="dia"
            defaultValue={day}
            max={today}
            className="min-h-12 rounded-xl border-2 border-line bg-surface px-3 text-base"
          />
          <button type="submit" data-testid="trips-day-go" className="min-h-12 rounded-full border-2 border-ink px-4 font-display text-base font-bold hover:bg-brand-50">
            Ver
          </button>
        </form>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1">
        <Link href={dayHref(cadetId, prev)} data-testid="trips-prev" className="inline-flex min-h-12 items-center font-bold text-brand-600 underline underline-offset-4">
          ← Día anterior
        </Link>
        {!isToday && (
          <Link href={dayHref(cadetId, next)} data-testid="trips-next" className="inline-flex min-h-12 items-center font-bold text-brand-600 underline underline-offset-4">
            Día siguiente →
          </Link>
        )}
      </div>

      {trips.length === 0 ? (
        <p data-testid="trips-empty" className="rounded-2xl border border-line bg-surface px-5 py-6 text-ink-muted">
          No llevó pedidos {isToday ? "hoy" : "ese día"}.
        </p>
      ) : (
        <>
          <p data-testid="trips-summary" className="text-lg font-semibold">
            {plural(summary.count)}
            {summary.inRoute > 0 && ` (${summary.inRoute} en camino)`} · Efectivo cobrado {formatMoney(summary.cashCollected)}
          </p>
          <ul className="space-y-3">
            {trips.map((t) => (
              <li key={t.id} data-testid="trip" data-order-number={t.number} className="rounded-2xl border border-line bg-surface px-4 py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <p className="min-w-0 text-lg">
                    <span className="font-display text-xl font-extrabold">#{t.number}</span>{" "}
                    <span data-testid="trip-customer" className="font-bold break-words">
                      {t.customerName ?? "Sin nombre"}
                    </span>
                  </p>
                  <span
                    data-testid="trip-status"
                    className={`rounded-full px-3 py-1 text-sm font-bold ${t.status === "entregado" ? "bg-green-100 text-green-900" : "bg-cheddar-400/40 text-ink"}`}
                  >
                    {t.status === "entregado" ? `Entregado ${tripTime(t.deliveredAt)}` : "En camino"}
                  </span>
                </div>
                <p data-testid="trip-address" className="mt-1 font-semibold break-words">
                  {tripAddress(t)}
                </p>
                {t.addressNotes && <p className="text-sm break-words text-ink-muted">Notas: {t.addressNotes}</p>}
                <p className="mt-1 text-sm break-words text-ink-muted">{t.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</p>
                <p className="mt-1 text-base">
                  <span data-testid="trip-payment" className="font-bold">
                    {tripPaymentLabel(t)}
                  </span>
                  <span className="text-ink-muted"> · Salió {tripTime(t.departedAt)}</span>
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
