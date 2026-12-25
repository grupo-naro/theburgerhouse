"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormMessage } from "@/components/ui/form-message";
import type { ActionState } from "@/lib/menu/action-state";
import { saveEstimatesAction } from "../actions";
import { EstimateFields, type EstimateKey } from "./estimate-fields";

/** The encargado's part of Ajustes: only the wait the customer is told. */
export function EstimatesForm({ initial }: { initial: Record<EstimateKey, number> }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveEstimatesAction, {});
  return (
    <form action={action}>
      <Card className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-xl font-extrabold">Tiempo estimado que ve el cliente (minutos)</h2>
          <p className="text-sm text-ink-muted">
            Lo ponés vos: no se calcula solo. Si el personal activa una Demora, esos minutos se suman a los dos.
          </p>
        </div>
        <FormMessage>{state.error}</FormMessage>
        <FormMessage tone="success">{state.message}</FormMessage>
        <EstimateFields value={(k) => state.values?.[k] ?? String(initial[k])} errors={state.fieldErrors ?? {}} />
        <div>
          <Button type="submit" disabled={pending}>
            {pending ? "Guardando…" : "Guardar tiempo estimado"}
          </Button>
        </div>
      </Card>
    </form>
  );
}
