"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { assignPickupPagerAction } from "@/app/(staff)/despacho/actions";
import { useGuardedAction } from "@/components/caja/use-guarded-action";
import { PAGER_MAX, PAGER_MIN } from "@/lib/orders/counter-schemas";
import { BigButton } from "./card-parts";
import { ModalDialog } from "./modal-dialog";

type PagerOrder = { id: number; number: number; channel: "web" | "counter"; fulfillment: "delivery" | "takeaway"; pagerNumber: number | null; customerName: string | null };

/** Only an app takeaway order gets a pager when its customer arrives (a counter sale gets it in the Venta). */
export const takesPickupPager = (o: Pick<PagerOrder, "channel" | "fulfillment">) => o.channel === "web" && o.fulfillment === "takeaway";

const parsePager = (text: string): number | null => {
  if (!/^\d{1,3}$/.test(text)) return null;
  const n = Number(text);
  return n >= PAGER_MIN && n <= PAGER_MAX ? n : null;
};

function PickupPagerDialog({
  order,
  suggested,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  order: PagerOrder;
  suggested: number | null;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (pager: number) => void;
}) {
  const titleId = useId();
  const [text, setText] = useState(String(order.pagerNumber ?? suggested ?? ""));
  const pager = parsePager(text);
  return (
    <ModalDialog titleId={titleId} testId="pickup-pager-dialog" busy={busy} onCancel={onCancel}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (pager !== null && !busy) onConfirm(pager);
        }}
        className="space-y-4 p-6"
      >
        <div>
          <h2 id={titleId} className="font-display text-2xl font-extrabold">
            {order.pagerNumber === null ? "Llegó el cliente" : "Cambiar llamador"} · pedido #{order.number}
          </h2>
          {order.customerName && <p className="mt-1 text-lg text-ink-muted">{order.customerName}</p>}
        </div>
        <div>
          <label htmlFor={`${titleId}-pager`} className="text-base font-bold">
            Número de llamador
          </label>
          <input
            id={`${titleId}-pager`}
            data-testid="pickup-pager-input"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            disabled={busy}
            value={text}
            onChange={(e) => setText(e.target.value.replace(/\D/g, "").slice(0, 3))}
            className="mt-1 min-h-16 w-full rounded-xl border-2 border-line bg-surface px-4 text-center font-display text-4xl font-extrabold tabular-nums"
          />
          {text !== "" && pager === null && (
            <p className="mt-1 text-sm font-semibold text-state-error">
              Del {PAGER_MIN} al {PAGER_MAX}
            </p>
          )}
          <p className="mt-2 text-sm text-ink-muted">Queda registrado que lo atendiste vos.</p>
        </div>
        {error && (
          <p role="alert" data-testid="pickup-pager-error" className="rounded-xl border border-state-error bg-red-50 px-4 py-2 text-base font-medium text-state-error">
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-14 rounded-full border-2 border-line bg-surface px-6 font-display text-lg font-bold hover:bg-brand-50 disabled:opacity-60"
          >
            Volver
          </button>
          <button
            type="submit"
            data-testid="pickup-pager-confirm"
            disabled={pager === null || busy}
            className="min-h-14 rounded-full bg-brand-600 px-6 font-display text-lg font-bold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Guardando…" : "Guardar llamador"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

/** «Llegó el cliente» / «Cambiar llamador» button + dialog on an app takeaway order's card. The card stays. */
export function PickupPagerControl({ order, suggested, disabled = false }: { order: PagerOrder; suggested: number | null; disabled?: boolean }) {
  const router = useRouter();
  const { run, pending, error, clearError } = useGuardedAction();
  const [open, setOpen] = useState(false);
  if (!takesPickupPager(order)) return null;
  return (
    <>
      <BigButton
        tone={order.pagerNumber === null ? "violet" : "ghost"}
        data-testid="pickup-pager"
        disabled={disabled || pending}
        aria-label={`${order.pagerNumber === null ? "Llegó el cliente" : "Cambiar llamador"}: pedido #${order.number}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          clearError();
          setOpen(true);
        }}
        className="mt-2 w-full !text-base"
      >
        {order.pagerNumber === null ? "Llegó el cliente" : "Cambiar llamador"}
      </BigButton>
      {open && (
        <PickupPagerDialog
          order={order}
          suggested={suggested}
          busy={pending}
          error={error}
          onCancel={() => setOpen(false)}
          onConfirm={(pagerNumber) =>
            run(() => assignPickupPagerAction({ orderId: order.id, pagerNumber }), {
              onOk: () => {
                setOpen(false);
                router.refresh();
              },
            })
          }
        />
      )}
    </>
  );
}

/** «Atendió: Romina» under the pager of an app takeaway order. */
export function AttendedBy({ name }: { name: string | null }) {
  if (!name) return null;
  return (
    <p data-testid="attended-by" className="mt-1 text-base font-semibold text-ink-muted">
      Atendió: <span className="text-ink">{name}</span>
    </p>
  );
}
