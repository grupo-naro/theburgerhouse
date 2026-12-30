import Link from "next/link";
import type { HistoryFilters } from "@/lib/history/filters";
import { HISTORY_MAX_DAYS } from "@/lib/history/filters";

/** A plain GET form: the URL is the source of truth (no client state). */

const field = "rounded-xl border border-line bg-surface px-3 py-2";

export function HistoryFiltersForm({ filters, shiftLabels }: { filters: HistoryFilters; shiftLabels: { manana: string; tarde: string } }) {
  return (
    <form method="get" action="/admin/historial" className="flex flex-wrap items-end gap-2 text-sm">
      <label className="flex flex-col gap-1">
        <span className="text-ink-muted">Desde</span>
        <input type="date" name="desde" required defaultValue={filters.from} className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-ink-muted">Hasta</span>
        <input type="date" name="hasta" required defaultValue={filters.to} className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-ink-muted">Turno</span>
        <select name="t" defaultValue={filters.shift ?? ""} className={field}>
          <option value="">Todo</option>
          <option value="manana">{shiftLabels.manana}</option>
          <option value="tarde">{shiftLabels.tarde}</option>
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-ink-muted">Canal</span>
        <select name="canal" defaultValue={filters.channel ?? ""} className={field}>
          <option value="">Todos</option>
          <option value="venta">Venta (mostrador)</option>
          <option value="retiro">App retiro</option>
          <option value="envio">App envío</option>
        </select>
      </label>
      <label className="flex min-w-48 flex-1 flex-col gap-1">
        <span className="text-ink-muted">Buscar</span>
        <input type="search" name="q" defaultValue={filters.q} maxLength={60} placeholder="Número o nombre del cliente" className={field} />
      </label>
      <button type="submit" className="rounded-full bg-brand-600 px-5 py-2 font-semibold text-white">
        Filtrar
      </button>
      <Link href="/admin/historial" className="rounded-full border border-line px-4 py-2 font-semibold text-ink hover:bg-brand-50">
        Hoy
      </Link>
      <p className="w-full text-ink-muted">Hasta {HISTORY_MAX_DAYS} días por consulta. Si el rango no es válido se muestra el día de hoy.</p>
    </form>
  );
}
