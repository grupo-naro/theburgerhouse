"use client";

import { useMemo, useState } from "react";
import { CajaBoard } from "@/components/caja/caja-board";
import { RecentSection } from "@/components/caja/recent-section";
import { useNow } from "@/components/caja/use-now";
import { CloseIcon, SearchIcon } from "@/components/menu/icons";
import type { Role } from "@/lib/auth/roles";
import { capabilitiesFor } from "@/lib/despacho/roles";
import { filterBoard, matchesOrder, normalizeQuery } from "@/lib/despacho/search";
import type { CajaOrder } from "@/lib/orders/caja-queries";
import type { DispatchBoard as Board } from "@/lib/orders/dispatch-queries";
import { DispatchBoard } from "./dispatch-board";

type Props = {
  board: Board;
  pending: CajaOrder[];
  /** Today's delivered and cancelled orders: shown only while searching. */
  closed: CajaOrder[];
  role: Role;
  serverNow: string;
  onTheWayMessage?: string;
};

/**
 * Tablero general: every order of every channel (approval, the lanes and, when searching, today's closed ones) with a
 * search bar that filters it all in place. The filter is presentation only: alerts and the delivery selection read the
 * whole board. The cashier approves from here like on Mostrador; the delivery manager sees approval read-only.
 */
export function GeneralBoard({ board, pending, closed, role, serverNow, onTheWayMessage }: Props) {
  const [query, setQuery] = useState("");
  const now = useNow(serverNow);
  const caps = capabilitiesFor(role);
  const searching = normalizeQuery(query) !== "";

  const shownPending = useMemo(() => (searching ? pending.filter((o) => matchesOrder(o, query)) : pending), [pending, query, searching]);
  const shownClosed = useMemo(() => (searching ? closed.filter((o) => matchesOrder(o, query)) : []), [closed, query, searching]);
  const nothing = useMemo(() => {
    if (!searching) return false;
    const b = filterBoard(board, query);
    const inLanes = b.preparing.length + b.ready.delivery.length + b.ready.takeaway.length + b.pickup.length + b.enRoute.length;
    return inLanes + shownPending.length + shownClosed.length === 0;
  }, [board, query, searching, shownPending.length, shownClosed.length]);

  return (
    <div className="space-y-6">
      <div role="search" className="sticky top-0 z-20 -mx-1 bg-bg/95 px-1 py-2 backdrop-blur">
        <label className="relative block">
          <span className="sr-only">Buscar pedido</span>
          <SearchIcon aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-6 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            data-testid="board-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuery("");
            }}
            placeholder="Buscar pedido: número o nombre"
            autoComplete="off"
            className="min-h-14 w-full rounded-full border-2 border-line bg-surface pr-14 pl-13 text-lg text-ink placeholder:text-ink-muted focus:border-brand-600 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {query !== "" && (
            <button
              type="button"
              data-testid="board-search-clear"
              aria-label="Borrar búsqueda"
              onClick={() => setQuery("")}
              className="absolute top-1/2 right-2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-ink hover:bg-brand-50"
            >
              <CloseIcon className="size-6" />
            </button>
          )}
        </label>
      </div>

      {nothing && (
        <p data-testid="board-search-empty" role="status" className="rounded-2xl border-2 border-dashed border-line px-6 py-8 text-center text-lg font-semibold text-ink">
          No hay pedidos con «{query.trim()}».
        </p>
      )}

      {(!searching || shownPending.length > 0) && (
        <CajaBoard
          pending={shownPending}
          recent={[]}
          failed={[]}
          serverNow={serverNow}
          hasStation
          show={{ pending: true, recent: false }}
          canReprint={caps.canEditContent}
          alerts={false}
          manageTitle={false}
          readOnlyPending={!caps.canEditContent}
        />
      )}

      <DispatchBoard board={board} role={role} serverNow={serverNow} onTheWayMessage={onTheWayMessage} query={query} />

      {shownClosed.length > 0 && (
        <div data-testid="closed-today">
          <h2 className="mb-3 font-display text-2xl font-extrabold text-ink">Entregados y cancelados de hoy</h2>
          <RecentSection orders={shownClosed} now={now} canReprint={caps.canEditContent} />
        </div>
      )}
    </div>
  );
}
