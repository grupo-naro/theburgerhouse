"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { quick, toState } from "@/lib/admin/action-helpers";
import { authorizeManager, type ActionState } from "@/lib/menu/action-state";
import { parseBoolValue, parseId } from "@/lib/menu/form-data";
import { revokeAllSessionsForUser, saveUser, setUserActive } from "@/lib/users/admin";
import { invalidateUsers } from "@/lib/users/cache";
import { userFromForm } from "@/lib/users/form-data";
import { manageableRoles } from "@/lib/users/scope";

/**
 * Thin wrappers: authorize -> parse FormData -> core (zod inside) -> invalidate.
 * The acting user AND the roles they may manage (admin: all; encargado: cajera,
 * encargada de delivery, cocina) come from the verified session, never from the form.
 * Passwords are never echoed back in the action state.
 */

export async function saveUserAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await authorizeManager();
  if ("state" in auth) return auth.state;
  const result = await saveUser(getDb(), userFromForm(fd), auth.session.user.id, manageableRoles(auth.session.user.role));
  if (!result.ok) return toState(result, fd, ["password"]);
  invalidateUsers();
  redirect("/admin/usuarios");
}

export async function toggleUserActiveAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return quick((session) => {
    const id = parseId(fd);
    const value = parseBoolValue(fd);
    return id && value !== null ? setUserActive(getDb(), id, value, session.user.id, manageableRoles(session.user.role)) : null;
  }, invalidateUsers, "manager");
}

export async function revokeSessionsAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return quick((session) => {
    const id = parseId(fd);
    return id ? revokeAllSessionsForUser(getDb(), id, manageableRoles(session.user.role)) : null;
  }, invalidateUsers, "manager");
}
