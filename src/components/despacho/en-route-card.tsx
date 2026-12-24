"use client";

import Link from "next/link";
import { useState } from "react";
import { markDeliveredAction, returnToDispatchAction } from "@/app/(staff)/despacho/actions";
import { PhoneIcon, PinIcon } from "@/components/menu/icons";
import { formatARS } from "@/domain/money";
import type { Capabilities } from "@/lib/despacho/roles";
import { routeTandas, tandaLabel } from "@/lib/despacho/route-tandas";
import type { DispatchCadet, DispatchOrder, EnRouteGroup } from "@/lib/orders/dispatch-queries";
import { AssignmentFix } from "./assignment-fix";
import { AgeBadge, BigButton, CardError, CustomerName, OrderNumber, PaymentBadge, Total } from "./card-parts";
import { NotifyCustomerLink } from "./notify-customer-link";
import { ReturnDialog } from "./return-dialog";
import { TandaField } from "./tanda-field";
import { useCardAction } from "./use-card-action";

type RouteOrderProps = { order: DispatchOrder; now: number; canControl: boolean; canAssign: boolean; others: DispatchCadet[] };

function RouteOrder({ order, now, canControl, canAssign, others }: RouteOrderProps) {
  const { exec, busy, error, clearError } = useCardAction();
  const [returning, setReturning] = useState(false);
  return (
    <li
      data-testid="route-order"
      data-order-number={order.number}
      data-leaving={busy ? "true" : undefined}
      className={`rounded-xl border border-line bg-surface p-3 transition-opacity ${busy && !returning ? "opacity-60" : ""}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <OrderNumber number={order.number} className="text-2xl" />
        <Total cents={order.total} className="text-xl" />
      </div>
      <CustomerName order={order} className="mt-1" />
      <p className="mt-1 flex items-start gap-1.5 text-base font-semibold break-words text-ink">
        <PinIcon className="mt-0.5 size-4 shrink-0 text-state-route" />
        {order.address}
      </p>
      <NotifyCustomerLink number={order.number} whatsapp={order.whatsapp} className="mt-2" />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <PaymentBadge order={order} />
        <AgeBadge order={order} lane="enRoute" now={now} align="items-start" />
      </div>
      {canAssign && (
        <div className="mt-2 space-y-2">
          <TandaField orderId={order.id} number={order.number} tanda={order.tanda} canEdit />
          <AssignmentFix orderIds={[order.id]} what={`el pedido #${order.number}`} of={`del pedido #${order.number}`} cadets={others} />
        </div>
      )}
      {canControl && (
        <div className="mt-3">
          {error && !returning && <CardError>{error}</CardError>}
          <div className="grid grid-cols-2 gap-2">
            <BigButton
              tone="green"
              data-testid="deliver"
              disabled={busy}
              aria-label={`Entregado: pedido #${order.number}`}
              onClick={() => exec(() => markDeliveredAction({ orderId: order.id }))}
              className="!px-3"
            >
              Entregado
            </BigButton>
            <BigButton
              tone="danger"
              data-testid="return-order"
              disabled={busy}
              aria-label={`No se pudo entregar el pedido #${order.number}`}
              onClick={() => {
                clearError();
                setReturning(true);
              }}
              className="!px-3 !text-base leading-tight"
            >
              No se pudo entregar
            </BigButton>
          </div>
        </div>
      )}
      {returning && (
        <ReturnDialog
          orderNumber={order.number}
          busy={busy}
          error={error}
          onCancel={() => setReturning(false)}
          onConfirm={(reason) => exec(() => returnToDispatchAction({ orderId: order.id, reason }), () => setReturning(false))}
        />
      )}
    </li>
  );
}

/** One cadet out on the street: who, how much cash they carry and their orders. */
type Props = { group: EnRouteGroup; phone: string | null; now: number; caps: Capabilities; /** Active cadets (for Cambiar cadete). */ cadets: DispatchCadet[] };

export function EnRouteCard({ group, phone, now, caps, cadets }: Props) {
  const { cadet, orders, cashPending, cashToStore } = group;
  const oldest = orders.reduce((a, b) => (Date.parse(b.statusSince) < Date.parse(a.statusSince) ? b : a), orders[0]);
  const hasCash = cashPending > 0;
  const others = cadets.filter((c) => c.id !== cadet.id);
  return (
    <section
      data-testid="cadet-group"
      data-cadet-id={cadet.id}
      aria-label={`Cadete ${cadet.name}`}
      className="rounded-2xl border border-line border-t-8 border-t-state-route bg-surface p-4 shadow-sm"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-2xl leading-tight font-extrabold text-ink">{cadet.name}</h3>
          {phone && (
            <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="mt-1 inline-flex min-h-12 items-center gap-1.5 text-base font-semibold text-brand-600 underline underline-offset-4">
              <PhoneIcon className="size-4" />
              {phone}
            </a>
          )}
        </div>
        <span data-testid="route-count" className="rounded-full bg-violet-100 px-3 py-1 text-base font-bold whitespace-nowrap text-violet-800">
          {orders.length} {orders.length === 1 ? "pedido" : "pedidos"}
        </span>
      </header>

      <div className="mt-3 flex flex-wrap items-center gap-2" data-testid="route-oldest">
        <span className="text-sm font-bold text-ink-muted">El más antiguo:</span>
        <AgeBadge order={oldest} lane="enRoute" now={now} align="items-start" />
      </div>

      <div className={`mt-3 rounded-xl px-4 py-2.5 ${hasCash ? "bg-cheddar-400/40 ring-1 ring-cheddar-600/60" : "bg-slate-100"}`}>
        <p className="text-sm font-bold tracking-wide text-ink-muted uppercase">Efectivo a rendir</p>
        <p data-testid="cash-pending" className="font-display text-3xl leading-tight font-extrabold text-ink tabular-nums">
          {formatARS(cashToStore)}
        </p>
        {/* The envíos are the cadet's: they collect more than they hand in. */}
        {cashPending !== cashToStore && (
          <p data-testid="cash-collect" className="text-base font-semibold text-ink">
            Cobra a los clientes {formatARS(cashPending)} (los envíos son del cadete)
          </p>
        )}
        {cashToStore > 0 && <p className="text-sm text-ink-muted">El efectivo se rinde solo al marcar Entregado.</p>}
      </div>

      <ul className="mt-3 space-y-3" aria-label={`Pedidos de ${cadet.name}`}>
        {routeTandas(orders).map(({ tanda, orders: list }) => (
          <li key={tanda ?? "none"} data-testid="route-tanda" data-tanda={tanda ?? "none"} className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-display text-lg font-extrabold text-violet-800">
                {tanda === null ? "Sin tanda" : `Tanda ${tanda}`}
                <span className="ml-2 text-sm font-bold text-ink-muted">
                  {list.length} {list.length === 1 ? "pedido" : "pedidos"}
                </span>
              </h4>
              {caps.canAssign && (tanda !== null || list.length > 1) && (
                <AssignmentFix
                  orderIds={list.map((o) => o.id)}
                  what={tandaLabel(tanda)}
                  of={`de ${tandaLabel(tanda)}`}
                  cadets={others}
                  size="group"
                />
              )}
            </div>
            <ul className="space-y-3">
              {list.map((o) => (
                <RouteOrder key={o.id} order={o} now={now} canControl={caps.canControlDelivery} canAssign={caps.canAssign} others={others} />
              ))}
            </ul>
          </li>
        ))}
      </ul>

      {caps.canRender && (
        <Link
          href={`/delivery/rendicion?cadet=${cadet.id}`}
          data-testid="render-link"
          className="mt-4 flex min-h-14 items-center justify-center rounded-full border-2 border-state-route px-5 font-display text-lg font-bold text-state-route hover:bg-violet-50"
        >
          Rendir
        </Link>
      )}
    </section>
  );
}
