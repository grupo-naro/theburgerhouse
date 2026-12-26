"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { changePaymentAction } from "@/app/(staff)/editar-pedido/actions";
import { useGuardedAction } from "@/components/caja/use-guarded-action";
import { formatARS } from "@/domain/money";
import { SPLIT_MESSAGES, splitFits } from "@/lib/orders/split-payment";
import { parsePesosInput } from "@/lib/pos/change";
import { BigButton } from "./card-parts";
import { ModalDialog } from "./modal-dialog";

type Method = "cash" | "transfer" | "split";
export type PaymentOrder = {
  id: number;
  number: number;
  total: number;
  paymentMethod: "cash" | "transfer";
  transferAmount: number | null;
};

const OPTIONS: { value: Method; label: string }[] = [
  { value: "cash", label: "Efectivo" },
  { value: "transfer", label: "Transferencia" },
  { value: "split", label: "Dividido" },
];

const currentMethod = (o: PaymentOrder): Method => (o.transferAmount != null ? "split" : o.paymentMethod);

type DialogProps = { order: PaymentOrder; busy: boolean; error: string | null; onCancel: () => void; onConfirm: (input: { method: Method; transferAmount?: number; verified: boolean }) => void };

/** Choose how the customer pays: cash, transfer or split (how much was transferred; the rest in cash). */
export function ChangePaymentDialog({ order, busy, error, onCancel, onConfirm }: DialogProps) {
  const titleId = useId();
  const [method, setMethod] = useState<Method>(currentMethod(order));
  const [transferText, setTransferText] = useState(order.transferAmount != null ? String(order.transferAmount / 100) : "");
  const [verified, setVerified] = useState(false);
  const transferred = parsePesosInput(transferText);
  const amountProblem =
    method !== "split" ? null : !transferred ? SPLIT_MESSAGES.AMOUNT_REQUIRED : !splitFits(order.total, transferred) ? SPLIT_MESSAGES.AMOUNT_TOO_HIGH : null;
  const needsTick = method !== "cash";
  const ready = amountProblem === null && (!needsTick || verified);
  const tickLabel =
    method === "split" && transferred && !amountProblem
      ? `Verifiqué la transferencia de ${formatARS(transferred)}`
      : `Verifiqué la transferencia de ${formatARS(order.total)}`;
  return (
    <ModalDialog titleId={titleId} testId="change-payment-dialog" busy={busy} onCancel={onCancel}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!ready || busy) return;
          onConfirm({ method, ...(method === "split" && transferred ? { transferAmount: transferred } : {}), verified });
        }}
        className="space-y-4 p-6"
      >
        <div>
          <h2 id={titleId} className="font-display text-2xl font-extrabold">
            Cambiar pago del pedido #{order.number}
          </h2>
          <p className="mt-1 text-ink-muted">
            Total <span className="font-bold tabular-nums text-ink">{formatARS(order.total)}</span>. Usalo cuando el cliente pide pagar de otra forma.
          </p>
        </div>
        <div role="group" aria-label="Método de pago" className="grid grid-cols-3 gap-2">
          {OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={method === o.value}
              data-testid={`change-pay-${o.value}`}
              disabled={busy}
              onClick={() => {
                setMethod(o.value);
                setVerified(false);
              }}
              className={`min-h-14 rounded-2xl border-2 px-2 font-display text-base font-extrabold disabled:opacity-60 ${
                method === o.value ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-surface hover:bg-brand-50"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
        {method === "split" && (
          <div className="rounded-2xl bg-bg p-3">
            <label htmlFor={`${titleId}-amount`} className="text-sm font-bold">
              Monto transferido
            </label>
            <div className="relative mt-1">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-display text-lg font-bold text-ink-muted">$</span>
              <input
                id={`${titleId}-amount`}
                inputMode="numeric"
                autoComplete="off"
                disabled={busy}
                value={transferText === "" ? "" : Number(transferText).toLocaleString("es-AR")}
                onChange={(e) => setTransferText(e.target.value.replace(/\D/g, "").slice(0, 9))}
                data-testid="change-pay-amount"
                className="min-h-12 w-full rounded-xl border border-line bg-surface pr-3 pl-8 text-right font-display text-xl font-bold tabular-nums"
              />
            </div>
            <p data-testid="change-pay-cash-part" className="mt-2 font-display text-lg font-extrabold">
              {amountProblem ?? `En efectivo: ${formatARS(order.total - transferred!)}`}
            </p>
          </div>
        )}
        {needsTick && (
          <label className="flex min-h-12 items-center gap-3 rounded-xl border border-line px-4 py-2 text-base font-semibold">
            <input
              type="checkbox"
              checked={verified}
              disabled={busy}
              onChange={(e) => setVerified(e.target.checked)}
              data-testid="change-pay-verified"
              className="size-6"
            />
            {tickLabel}
          </label>
        )}
        {error && (
          <p role="alert" className="rounded-xl border border-state-error bg-red-50 px-4 py-2 text-sm font-medium text-state-error">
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
            data-testid="change-pay-confirm"
            disabled={!ready || busy}
            className="min-h-14 rounded-full bg-brand-600 px-6 font-display text-lg font-bold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Guardando…" : "Guardar pago"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

/**
 * "Cambiar pago" button + dialog for a web order's card (until it leaves). The card stays: on success the dialog
 * closes and the board refreshes (the SSE "updated" event does it too) with the new payment chip.
 */
export function ChangePaymentControl({ order, disabled = false }: { order: PaymentOrder; disabled?: boolean }) {
  const router = useRouter();
  const { run, pending, error, clearError } = useGuardedAction();
  const [open, setOpen] = useState(false);
  return (
    <>
      <BigButton
        tone="ghost"
        data-testid="change-payment"
        disabled={disabled || pending}
        aria-label={`Cambiar el pago del pedido #${order.number}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          clearError();
          setOpen(true);
        }}
        className="mt-2 w-full !text-base"
      >
        Cambiar pago
      </BigButton>
      {open && (
        <ChangePaymentDialog
          order={order}
          busy={pending}
          error={error}
          onCancel={() => setOpen(false)}
          onConfirm={(input) =>
            run(() => changePaymentAction({ orderId: order.id, ...input }), {
              onOk: () => {
                setOpen(false);
                router.refresh();
              },
              onFail: () => router.refresh(),
            })
          }
        />
      )}
    </>
  );
}
