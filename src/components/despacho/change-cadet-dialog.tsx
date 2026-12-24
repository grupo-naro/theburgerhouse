"use client";

import { useId, useState } from "react";
import type { DispatchCadet } from "@/lib/orders/dispatch-queries";
import { ModalDialog } from "./modal-dialog";

type Props = {
  /** "de la tanda 3" / "del pedido #12". */
  of: string;
  count: number;
  /** Active cadets that can take them (the current one already left out). */
  cadets: DispatchCadet[];
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (cadetId: number) => void;
};

/** Pick the cadet who actually carries these en-camino orders; they stay en camino with the new one. */
export function ChangeCadetDialog({ of, count, cadets, busy, error, onCancel, onConfirm }: Props) {
  const titleId = useId();
  const [picked, setPicked] = useState<number | null>(null);
  const cadet = cadets.find((c) => c.id === picked);
  return (
    <ModalDialog titleId={titleId} testId="change-cadet-dialog" busy={busy} onCancel={onCancel}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (cadet && !busy) onConfirm(cadet.id);
        }}
        className="space-y-4 p-6"
      >
        <div>
          <h2 id={titleId} className="font-display text-2xl font-extrabold">
            Cambiar cadete {of}
          </h2>
          <p className="mt-1 text-ink-muted">
            {count === 1 ? "El pedido sigue en camino" : `Los ${count} pedidos siguen en camino`} con el cadete que elijas, y el efectivo a rendir pasa con ellos.
          </p>
        </div>
        {cadets.length === 0 ? (
          <p className="rounded-xl bg-slate-100 px-4 py-3 text-base">No hay otro cadete activo.</p>
        ) : (
          <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-bold">¿Quién lo lleva?</legend>
            {cadets.map((c) => (
              <label
                key={c.id}
                className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 px-4 text-lg font-bold ${
                  picked === c.id ? "border-state-route bg-violet-50" : "border-line bg-surface hover:bg-violet-50"
                }`}
              >
                <input type="radio" name="cadet" value={c.id} checked={picked === c.id} disabled={busy} onChange={() => setPicked(c.id)} className="size-5 accent-violet-700" />
                {c.name}
              </label>
            ))}
          </fieldset>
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
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!cadet || busy}
            className="min-h-14 rounded-full bg-state-route px-6 font-display text-lg font-bold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Guardando…" : cadet ? `Pasar a ${cadet.name}` : "Elegí un cadete"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
