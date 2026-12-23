"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { buttonClass, type ButtonSize } from "./button";

type State = { error?: string; message?: string };

/**
 * "Eliminar" with an inline two-step confirmation: the first tap asks ("¿Eliminar X? No se puede deshacer."),
 * "Sí, eliminar" submits the Server Action, "Cancelar" goes back. A refusal (e.g. "está dentro del combo…")
 * is shown right there. Hidden inputs carry the (untrusted) ids; the action re-validates them.
 */
export function DeleteButton({
  action,
  fields,
  name,
  warning,
  size = "sm",
  fullWidth = false,
}: {
  action: (prev: State, formData: FormData) => Promise<State>;
  fields: Record<string, string | number>;
  /** What is being deleted, as the admin reads it (e.g. "Coca-Cola"). */
  name: string;
  /** Extra line under the question (e.g. "También se eliminan sus 4 productos."). */
  warning?: string;
  size?: ButtonSize;
  fullWidth?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, {} as State);
  const [asking, setAsking] = useState(false);
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (asking) confirmRef.current?.focus();
  }, [asking]);

  if (!asking) {
    return (
      <div className={fullWidth ? "flex w-full flex-col" : "inline-flex flex-col"}>
        <button
          type="button"
          aria-label={`Eliminar ${name}`}
          onClick={() => setAsking(true)}
          className={`${buttonClass("danger", size)} ${fullWidth ? "w-full" : ""}`}
        >
          Eliminar
        </button>
        {state.error ? (
          <span role="alert" className="text-xs text-state-error">
            {state.error}
          </span>
        ) : null}
      </div>
    );
  }
  return (
    <form
      action={(fd) => {
        setAsking(false);
        formAction(fd);
      }}
      role="group"
      aria-label={`Confirmar eliminar ${name}`}
      className="flex flex-col gap-2 rounded-xl border border-state-error bg-red-50 p-3 text-sm"
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <p className="font-semibold text-ink [overflow-wrap:anywhere]">¿Eliminar {name}? No se puede deshacer.</p>
      {warning ? <p className="text-ink">{warning}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button ref={confirmRef} type="submit" disabled={pending} className={buttonClass("danger", size)}>
          Sí, eliminar
        </button>
        <button type="button" onClick={() => setAsking(false)} className={buttonClass("secondary", size)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
