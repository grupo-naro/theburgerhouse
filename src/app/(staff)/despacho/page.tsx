import { Suspense } from "react";
import { getDb } from "@/db/client";
import { GeneralBoard } from "@/components/despacho/general-board";
import { EditorMenuProvider } from "@/components/orders/editor-menu";
import { StaffShell, StaffShellFallback } from "@/components/staff/staff-shell";
import { ToastProvider } from "@/components/ui/toast";
import { requireGeneralView } from "@/lib/auth/workspace";
import { getMenu } from "@/lib/menu/queries";
import { listClosedToday, listPendingApproval } from "@/lib/orders/caja-queries";
import { getDispatchBoard } from "@/lib/orders/dispatch-queries";
import { getOnTheWayMessage } from "@/lib/settings";

export const metadata = { title: "Tablero general · The Burger House 828" };

async function DespachoPage() {
  // Every order in one place, with a search: managers, the cashier (Mostrador station) and the delivery manager (Delivery station).
  const session = await requireGeneralView("despacho", "/despacho");

  const db = getDb();
  const now = new Date();
  const [menu, board, pending, closed, onTheWayMessage] = await Promise.all([
    // The order editor (add products on a card) picks from the public menu (cached), like the workspaces.
    getMenu(),
    getDispatchBoard(db, { now }),
    listPendingApproval(db, { now }),
    // Today's delivered and cancelled orders: the search also finds them.
    listClosedToday(db, { now }),
    getOnTheWayMessage(db),
  ]);

  return (
    <StaffShell session={session}>
      <h1 className="sr-only">Tablero general · Despacho</h1>
      <ToastProvider>
        <EditorMenuProvider menu={menu}>
          <GeneralBoard
            board={board}
            pending={pending}
            closed={closed}
            role={session.user.role}
            serverNow={now.toISOString()}
            onTheWayMessage={onTheWayMessage}
          />
        </EditorMenuProvider>
      </ToastProvider>
    </StaffShell>
  );
}

/** Dynamic (cookies + DB): everything runs inside Suspense; the guards run in the page itself. */
export default function Page() {
  return (
    <Suspense fallback={<StaffShellFallback />}>
      <DespachoPage />
    </Suspense>
  );
}
