import type { Role } from "@/lib/auth/roles";

const ALL: readonly Role[] = ["admin", "cajera", "encargada_delivery", "cocina", "encargado"];
/** The encargado manages the floor staff only: never admins nor other encargados (so nobody can raise their own access). */
const FLOOR_STAFF: readonly Role[] = ["cajera", "encargada_delivery", "cocina"];

/** The roles a user may list, create and change in Usuarios. Always derive it from the verified session. */
export function manageableRoles(role: Role): readonly Role[] {
  if (role === "admin") return ALL;
  if (role === "encargado") return FLOOR_STAFF;
  return [];
}
