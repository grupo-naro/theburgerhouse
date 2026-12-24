"use client";

import { useState } from "react";
import { changeCadetAction, undoAssignmentAction } from "@/app/(staff)/despacho/actions";
import type { DispatchCadet } from "@/lib/orders/dispatch-queries";
import { CardError } from "./card-parts";
import { ChangeCadetDialog } from "./change-cadet-dialog";
import { UndoAssignmentDialog } from "./undo-assignment-dialog";
import { useCardAction } from "./use-card-action";

type Props = {
  orderIds: number[];
  /** "la tanda 3" / "el pedido #12" (Volver a Listos …). */
  what: string;
  /** "de la tanda 3" / "del pedido #12" (Cambiar cadete …). */
  of: string;
  /** Active cadets other than the one who has them now. */
  cadets: DispatchCadet[];
  size?: "group" | "order";
};

/** Fixing an assignment after the fact: Cambiar cadete / Volver a Listos for a whole tanda or one order. */
export function AssignmentFix({ orderIds, what, of, cadets, size = "order" }: Props) {
  const { exec, busy, error, clearError } = useCardAction();
  const [open, setOpen] = useState<"change" | "undo" | null>(null);
  const close = () => setOpen(null);
  const btn = `min-h-12 rounded-full border-2 px-2 font-bold leading-tight disabled:opacity-60 ${size === "group" ? "text-base" : "text-sm"}`;
  return (
    <>
      {error && !open && <CardError>{error}</CardError>}
      <div className={`grid grid-cols-2 gap-2 ${size === "group" ? "w-full" : ""}`}>
        <button
          type="button"
          disabled={busy}
          aria-label={`Cambiar cadete ${of}`}
          onClick={() => {
            clearError();
            setOpen("change");
          }}
          className={`${btn} border-state-route text-state-route hover:bg-violet-50`}
        >
          Cambiar cadete
        </button>
        <button
          type="button"
          disabled={busy}
          aria-label={`Volver a Listos ${what}`}
          onClick={() => {
            clearError();
            setOpen("undo");
          }}
          className={`${btn} border-line text-ink hover:bg-slate-100`}
        >
          Volver a Listos
        </button>
      </div>
      {open === "change" && (
        <ChangeCadetDialog
          of={of}
          count={orderIds.length}
          cadets={cadets}
          busy={busy}
          error={error}
          onCancel={close}
          onConfirm={(cadetId) => exec(() => changeCadetAction({ orderIds, cadetId }), close)}
        />
      )}
      {open === "undo" && (
        <UndoAssignmentDialog what={what} count={orderIds.length} busy={busy} error={error} onCancel={close} onConfirm={() => exec(() => undoAssignmentAction({ orderIds }), close)} />
      )}
    </>
  );
}
