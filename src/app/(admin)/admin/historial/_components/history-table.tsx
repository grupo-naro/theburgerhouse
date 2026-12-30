import { Card } from "@/components/ui/card";
import { formatARS } from "@/domain/money";
import { SHIFT_LABEL } from "@/lib/analytics/shift";
import { STATUS_LABEL } from "@/lib/caja/labels";
import { CHANNEL_LABEL, eventText, paymentSplit, paymentText } from "@/lib/history/copy";
import { HISTORY_LIMIT, type HistoryRow, type HistoryTotals } from "@/lib/history/queries";

const TZ = "America/Argentina/Buenos_Aires";
const dateTime = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TZ });
const time = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TZ });
const plural = (n: number, one: string, many: string) => `${n.toLocaleString("es-AR")} ${n === 1 ? one : many}`;

export function HistoryTotalsBar({ totals }: { totals: HistoryTotals }) {
  const cell = (label: string, value: string) => (
    <div className="flex flex-col">
      <span className="text-sm text-ink-muted">{label}</span>
      <span className="font-display text-xl font-extrabold">{value}</span>
    </div>
  );
  return (
    <Card data-testid="history-totals" className="flex flex-wrap items-end gap-x-8 gap-y-3">
      <span className="sr-only">
        {plural(totals.orders, "pedido", "pedidos")} · Facturación {formatARS(totals.revenue)} · Efectivo {formatARS(totals.cash)} · Transferencia{" "}
        {formatARS(totals.transfer)}
      </span>
      <div aria-hidden className="contents">
        {cell("Pedidos", plural(totals.orders, "pedido", "pedidos"))}
        {cell("Facturación (sin envío)", formatARS(totals.revenue))}
        {cell("Efectivo", formatARS(totals.cash))}
        {cell("Transferencia", formatARS(totals.transfer))}
      </div>
      <span className="text-sm text-ink-muted">
        Envíos {formatARS(totals.deliveryFees)} · {plural(totals.cancelled, "cancelado", "cancelados")}
      </span>
    </Card>
  );
}

export function HistoryTable({ rows, truncated }: { rows: HistoryRow[]; truncated: boolean }) {
  if (rows.length === 0)
    return (
      <Card data-testid="history-empty">
        <p className="text-ink-muted">No hay pedidos con estos filtros.</p>
      </Card>
    );
  return (
    <div className="flex flex-col gap-2">
      {truncated && (
        <p data-testid="history-truncated" className="rounded-xl bg-brand-50 px-4 py-2 text-sm font-semibold">
          Se muestran los {HISTORY_LIMIT} pedidos más nuevos. Los totales cuentan todos; acotá las fechas para ver el resto.
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <HistoryItemRow key={r.id} row={r} />
        ))}
      </ul>
    </div>
  );
}

function HistoryItemRow({ row: r }: { row: HistoryRow }) {
  const who = r.channel === "envio" && r.cadetName ? `${r.attendedBy ?? "—"} · Cadete: ${r.cadetName}` : (r.attendedBy ?? "—");
  return (
    <li data-testid="history-row" data-number={r.number} className="rounded-2xl border border-line bg-surface p-3 shadow-sm">
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm md:grid-cols-[5rem_8rem_1fr_7rem_8rem_7rem_1fr] md:items-center">
        <span className="font-display text-lg font-extrabold">#{r.number}</span>
        <span>
          {dateTime.format(r.createdAt)}
          <span className="block text-xs text-ink-muted">{SHIFT_LABEL[r.shift]}</span>
        </span>
        <span className="font-semibold">{r.customerName ?? "Sin nombre"}</span>
        <span>{CHANNEL_LABEL[r.channel]}</span>
        <span className={r.status === "cancelado" ? "font-semibold text-state-error" : ""}>{STATUS_LABEL[r.status]}</span>
        <span className="font-semibold tabular-nums">{formatARS(r.total)}</span>
        <span>
          {paymentText(r)}
          <span data-testid="history-split" className="block text-xs font-semibold">
            <span className="whitespace-nowrap">Efectivo {formatARS(paymentSplit(r).cash)}</span> · <span className="whitespace-nowrap">Transf. {formatARS(paymentSplit(r).transfer)}</span>
          </span>
          <span className="block text-xs text-ink-muted">Atendió: {who}</span>
        </span>
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer font-semibold text-brand-600">Ver detalle</summary>
        <div data-testid="history-detail" className="mt-2 grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <ul className="flex flex-col gap-1">
              {r.items.map((i, idx) => (
                <li key={idx}>
                  <span className="font-semibold">{i.name}</span>
                  {i.modifiers.length > 0 && <span className="text-ink-muted"> · {i.modifiers.join(", ")}</span>}
                  {i.note && <span className="block text-xs italic text-ink-muted">Nota: {i.note}</span>}
                </li>
              ))}
            </ul>
            <p className="text-ink-muted">
              Subtotal {formatARS(r.subtotal)}
              {r.deliveryFee > 0 && ` · Envío ${formatARS(r.deliveryFee)}`} · Total {formatARS(r.total)}
            </p>
            {r.pagerNumber !== null && <p>Llamador {r.pagerNumber}</p>}
            {r.address && (
              <p>
                {r.address}
                {r.crossStreets && ` (entre ${r.crossStreets})`}
                {r.addressNotes && <span className="block text-xs text-ink-muted">{r.addressNotes}</span>}
              </p>
            )}
            {r.whatsapp && <p>WhatsApp: {r.whatsapp}</p>}
          </div>
          <ol data-testid="history-events" className="flex flex-col gap-1 border-l-2 border-line pl-3">
            {r.events.length === 0 && <li className="text-ink-muted">Sin pasos registrados.</li>}
            {r.events.map((e, idx) => (
              <li key={idx}>
                <span className="tabular-nums text-ink-muted">{time.format(e.at)}</span> · <span className="font-semibold">{e.userName ?? "Cliente"}</span> ·{" "}
                {eventText(e)}
              </li>
            ))}
          </ol>
        </div>
      </details>
    </li>
  );
}
