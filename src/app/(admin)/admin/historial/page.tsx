import { getDb } from "@/db/client";
import { businessDateFor } from "@/db/order-number";
import { SHIFT_LABEL } from "@/lib/analytics/shift";
import { requireSessionOrRedirect } from "@/lib/auth/guards";
import { parseHistoryFilters } from "@/lib/history/filters";
import { listHistory } from "@/lib/history/queries";
import { getBusinessDayCutoff, getShiftChange } from "@/lib/settings";
import { HistoryFiltersForm } from "./_components/history-filters";
import { HistoryTable, HistoryTotalsBar } from "./_components/history-table";

export const metadata = { title: "Historial · Administración" };

/** Every sale, filterable by dates, shift, channel and number/name (spec 2026-12-29-historial). Admin only, no PIN. */
export default async function AdminHistoryPage({ searchParams }: PageProps<"/admin/historial">) {
  await requireSessionOrRedirect(["admin"], "/admin/historial");
  const sp = await searchParams;
  const one = (k: string) => {
    const v = sp[k];
    return typeof v === "string" ? v : undefined;
  };
  const db = getDb();
  const [cutoff, change] = await Promise.all([getBusinessDayCutoff(db), getShiftChange(db)]);
  const today = businessDateFor(new Date(), cutoff);
  const filters = parseHistoryFilters({ desde: one("desde"), hasta: one("hasta"), t: one("t"), canal: one("canal"), q: one("q") }, today);
  const history = await listHistory(db, filters, { cutoff, change });
  const shiftLabels = { manana: `${SHIFT_LABEL.manana} (${cutoff} a ${change})`, tarde: `${SHIFT_LABEL.tarde} (${change} a ${cutoff})` };

  return (
    <section className="flex flex-col gap-5">
      <h1 className="font-display text-3xl font-extrabold text-brand-600">Historial</h1>
      <HistoryFiltersForm filters={filters} shiftLabels={shiftLabels} />
      <HistoryTotalsBar totals={history.totals} />
      <HistoryTable rows={history.rows} truncated={history.truncated} />
    </section>
  );
}
