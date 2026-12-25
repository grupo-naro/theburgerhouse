import { getDb } from "@/db/client";
import { StaffShell } from "@/components/staff/staff-shell";
import { EditorMenuProvider } from "@/components/orders/editor-menu";
import { SectorWorkspace } from "@/components/staff/sector-workspace";
import { ToastProvider } from "@/components/ui/toast";
import { isManager } from "@/lib/auth/roles";
import { requireWorkspace } from "@/lib/auth/workspace";
import { getMenu } from "@/lib/menu/queries";
import { parseTab } from "@/lib/caja/workspaces";
import { listFailedPrintJobs, listPendingApproval, listRecentProcessed } from "@/lib/orders/caja-queries";
import { getDispatchBoard } from "@/lib/orders/dispatch-queries";
import { getOnTheWayMessage } from "@/lib/settings";
import type { Sector } from "@/lib/orders/sector";

type Config = { sector: Sector; path: string; title: string; /** Which orders of the sector the screen shows (null = every channel). */ channel: "web" | "counter" | null };
const CONFIG: Record<"mostrador" | "llamadores" | "delivery", Config> = {
  // The app orders of the counter sector: approval + in flight (the counter sales live in Llamadores, so they never mix).
  mostrador: { sector: "mostrador", path: "/mostrador/pedidos", title: "Mostrador", channel: "web" },
  // The counter sales made in Venta (each with its pager), apart from the app orders.
  llamadores: { sector: "mostrador", path: "/mostrador/llamadores", title: "Llamadores", channel: "counter" },
  delivery: { sector: "delivery", path: "/delivery", title: "Gestión Delivery", channel: "web" },
};

/**
 * Server half of the order workspaces (/mostrador/pedidos, /mostrador/llamadores and /delivery): guards by station kind,
 * reads ONLY the sector's orders of the screen's channel (filters in the queries), and hands them to the workspace.
 */
export async function SectorWorkspacePage({
  which,
  searchParams,
}: {
  which: keyof typeof CONFIG;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { sector, path, title, channel } = CONFIG[which];
  /** Only Mostrador approves app orders (and owns their alert); Llamadores leaves that to the staff bar. */
  const approves = which === "mostrador";
  // The cashier enters both (she also runs the delivery from her Mostrador station); the delivery manager only Delivery.
  const roles = sector === "delivery" ? (["cajera", "encargada_delivery", "admin", "encargado"] as const) : (["cajera", "admin", "encargado"] as const);
  const { session } = await requireWorkspace(sector, [...roles], path);
  // The cashier approves app orders: on Gestión Delivery the staff shell keeps announcing them (beep, badge, title),
  // so the workspace leaves the tab title to the shell. Everyone else's workspace owns its alert and title as before.
  const shellAlerts = sector === "delivery" && session.user.role === "cajera";
  const sp = await searchParams;

  const db = getDb();
  const now = new Date();
  const scope = { sector, channel } as const;
  // The order editor picks products from the public menu (cached): edit / add buttons exist only in these workspaces.
  const [menu, pending, recent, board, failed, onTheWayMessage] = await Promise.all([
    getMenu(),
    // Only Mostrador approves: the cashier approves every app order, delivery included (the delivery manager has no list).
    approves ? listPendingApproval(db, { now, sector, channel: "web" }) : Promise.resolve([]),
    // Recientes: Mostrador sees the app orders of every fulfillment (takeaway + delivery); Llamadores the counter sales; delivery its orders.
    listRecentProcessed(db, { limit: 30, now, ...scope }),
    getDispatchBoard(db, { now, ...scope }),
    // Failed tickets belong to the station: shown on Mostrador only. Delivery stations never print.
    session.stationId === null || !approves ? Promise.resolve([]) : listFailedPrintJobs(db, session.stationId, { sector: isManager(session.user.role) ? null : sector }),
    // The «Avisar que salió» text (Ajustes), read fresh on every load.
    getOnTheWayMessage(db),
  ]);

  return (
    <StaffShell session={session} ownsOrderAlert={approves || (sector === "delivery" && !shellAlerts)}>
      <h1 className="sr-only">{title}</h1>
      <ToastProvider>
        <EditorMenuProvider menu={menu}>
        <SectorWorkspace
          sector={sector}
          role={session.user.role}
          initialTab={parseTab(sector, sp.tab)}
          pending={pending}
          recent={recent}
          failed={failed}
          board={board}
          serverNow={now.toISOString()}
          hasStation={session.stationId !== null}
          title={title}
          path={path}
          approves={approves}
          ownsTitle={!shellAlerts}
          onTheWayMessage={onTheWayMessage}
        />
        </EditorMenuProvider>
      </ToastProvider>
    </StaffShell>
  );
}
