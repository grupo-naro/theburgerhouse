import { redirect } from "next/navigation";
import { requireSessionOrRedirect } from "@/lib/auth/guards";
import { isManager, type AuthSession, type Role } from "@/lib/auth/roles";
import { legacyRedirectTarget } from "@/lib/caja/workspaces";
import { workspaceAllowed, type Sector } from "@/lib/orders/sector";

/** Why /estacion was opened: lets it explain the redirect. */
export const WRONG_STATION_REASON = "sector";

function stationUrl(next: string, reason?: string): string {
  const q = new URLSearchParams({ next });
  if (reason) q.set("motivo", reason);
  return `/estacion?${q.toString()}`;
}

/**
 * Guard of a sector workspace page (the real check; the nav only hides links). Staff must sit at a
 * station of the workspace's kind, except the cashier at a Mostrador station, who also runs Delivery: no station -> pick one; the wrong kind (a cashier at a Delivery
 * station, ...) -> pick another, with an explanation. Admin enters every workspace (scope = the
 * workspace's sector, so they see that sector's orders) with or without a station.
 */
export async function requireWorkspace(
  sector: Sector,
  roles: Role[],
  path: string,
): Promise<{ session: AuthSession; scope: Sector }> {
  const session = await requireSessionOrRedirect(roles, path);
  if (isManager(session.user.role)) return { session, scope: sector };
  if (session.stationId === null) redirect(stationUrl(path));
  if (session.stationKind === null || !workspaceAllowed(session.user.role, session.stationKind, sector)) redirect(stationUrl(path, WRONG_STATION_REASON));
  return { session, scope: sector };
}

/**
 * Guard of the general URLs. /caja: admin keeps it as a read-all view, staff are sent to their sector workspace.
 * /despacho (Tablero general): also the cashier and the delivery manager, at a station of their own kind like their
 * workspaces (cashier: Mostrador; delivery manager: Delivery); managers with or without a station.
 */
export async function requireGeneralView(legacy: "caja" | "despacho", path: string): Promise<AuthSession> {
  const session = await requireSessionOrRedirect(["cajera", "encargada_delivery", "admin", "encargado"], path);
  const target = legacyRedirectTarget(legacy, session.user.role);
  if (target) redirect(target);
  if (isManager(session.user.role)) return session;
  const own: Sector = session.user.role === "cajera" ? "mostrador" : "delivery";
  if (session.stationId === null) redirect(stationUrl(path));
  if (session.stationKind === null || !workspaceAllowed(session.user.role, session.stationKind, own)) redirect(stationUrl(path, WRONG_STATION_REASON));
  return session;
}
