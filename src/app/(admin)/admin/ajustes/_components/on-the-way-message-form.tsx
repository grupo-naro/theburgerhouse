"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Textarea } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import type { ActionState } from "@/lib/menu/action-state";
import { ON_THE_WAY_MESSAGE_MAX } from "@/lib/settings/on-the-way-message";
import { saveOnTheWayMessageAction } from "../actions";

/** The WhatsApp text of «Avisar que salió» (admin and encargado). Blank = the factory text. */
export function OnTheWayMessageForm({ initial }: { initial: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveOnTheWayMessageAction, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action}>
      <Card className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-xl font-extrabold">Mensaje de pedido en camino</h2>
          <p className="text-sm text-ink-muted">
            Es el WhatsApp que se le abre al cliente con el botón «Avisar que salió». Si lo dejás vacío, vuelve el mensaje de fábrica.
          </p>
        </div>
        <FormMessage>{state.error}</FormMessage>
        <FormMessage tone="success">{state.message}</FormMessage>
        <Field label="Mensaje" htmlFor="onTheWayMessage" error={fe.onTheWayMessage}>
          <Textarea
            id="onTheWayMessage"
            name="onTheWayMessage"
            rows={4}
            maxLength={ON_THE_WAY_MESSAGE_MAX}
            defaultValue={state.values?.onTheWayMessage ?? initial}
            error={fe.onTheWayMessage}
          />
        </Field>
        <div>
          <Button type="submit" disabled={pending}>
            {pending ? "Guardando…" : "Guardar mensaje"}
          </Button>
        </div>
      </Card>
    </form>
  );
}
