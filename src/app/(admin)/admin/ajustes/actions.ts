"use server";

import { getDb } from "@/db/client";
import { setAnalyticsPin } from "@/lib/analytics/pin";
import { GENERIC_ACTION_ERROR, quick, toState } from "@/lib/admin/action-helpers";
import { authorizeAdmin, authorizeManager, type ActionState } from "@/lib/menu/action-state";
import { parseBoolValue } from "@/lib/menu/form-data";
import { saveEstimates, saveOnTheWayMessage, saveSettings, setAcceptingOrders } from "@/lib/settings/admin";
import { invalidateSettings } from "@/lib/settings/cache";
import { estimatesFromForm, onTheWayMessageFromForm, settingsFromForm } from "@/lib/settings/form-data";

/** Thin wrappers: authorize -> parse FormData -> core (zod inside) -> invalidate. */

export async function saveSettingsAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await authorizeAdmin();
  if ("state" in auth) return auth.state;
  let result;
  try {
    result = await saveSettings(getDb(), settingsFromForm(fd));
  } catch {
    return { error: GENERIC_ACTION_ERROR };
  }
  if (!result.ok) return toState(result, fd);
  invalidateSettings();
  return { message: "Ajustes guardados" };
}

/** The estimate card (admin and encargado): writes only the four estimate minutes. */
export async function saveEstimatesAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await authorizeManager();
  if ("state" in auth) return auth.state;
  let result;
  try {
    result = await saveEstimates(getDb(), estimatesFromForm(fd));
  } catch {
    return { error: GENERIC_ACTION_ERROR };
  }
  if (!result.ok) return toState(result, fd);
  invalidateSettings();
  return { message: "Tiempo estimado guardado" };
}

/** The «Avisar que salió» WhatsApp text (admin and encargado): writes only that message. */
export async function saveOnTheWayMessageAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await authorizeManager();
  if ("state" in auth) return auth.state;
  let result;
  try {
    result = await saveOnTheWayMessage(getDb(), onTheWayMessageFromForm(fd));
  } catch {
    return { error: GENERIC_ACTION_ERROR };
  }
  if (!result.ok) return toState(result, fd);
  invalidateSettings();
  return { message: "Mensaje guardado" };
}

/** Quick open/closed switch on the page (admin and encargado). */
export async function toggleAcceptingOrdersAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return quick(
    () => {
      const value = parseBoolValue(fd);
      return value === null ? null : setAcceptingOrders(getDb(), value);
    },
    invalidateSettings,
    "manager",
  );
}

/** Analytics PIN: separate form; needs the logged-in admin's password. Secrets are never echoed back. */
export async function setAnalyticsPinAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await authorizeAdmin();
  if ("state" in auth) return auth.state;
  const str = (k: string) => {
    const v = fd.get(k);
    return typeof v === "string" ? v : "";
  };
  let result;
  try {
    result = await setAnalyticsPin(getDb(), auth.session.user.id, { pin: str("pin"), pinConfirm: str("pinConfirm"), password: str("password") });
  } catch {
    return { error: GENERIC_ACTION_ERROR };
  }
  if (!result.ok) return toState(result, fd, ["pin", "pinConfirm", "password"]);
  return { message: "PIN de analíticas guardado" };
}
