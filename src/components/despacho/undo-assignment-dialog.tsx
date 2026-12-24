"use client";

import { useId } from "react";
import { ModalDialog } from "./modal-dialog";

type Props = { what: string; count: number; busy: boolean; error: string | null; onCancel: () => void; onConfirm: () => void };

/** Undo an assignment (the kitchen sent another tanda first): back to Listos without a cadet, not a failed delivery. */
export function UndoAssignmentDialog({ what, count, busy, error, onCancel, onConfirm }: Props) {
  const titleId = useId();
  return (
    <ModalDialog titleId={titleId} testId="undo-dialog" busy={busy} onCancel={onCancel}>
      <div className="space-y-4 p-6">
        <div>
          <h2 id={titleId} className="font-display text-2xl font-extrabold">
            ¿Volver a Listos {what}?
          </h2>
          <p className="mt-1 text-ink-muted">
            {count === 1 ? "Queda sin cadete" : `Los ${count} pedidos quedan sin cadete`} en Listos · Delivery, para asignarlos de nuevo. No cuenta como entrega fallida.
          </p>
        </div>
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
            Cancelar
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="min-h-14 rounded-full bg-ink px-6 font-display text-lg font-bold text-white hover:bg-ink/85 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Guardando…" : "Volver a Listos"}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
