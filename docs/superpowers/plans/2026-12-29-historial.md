# Historial de ventas — plan

**Spec:** docs/superpowers/specs/2026-12-29-historial-design.md

## Task 1: Filtros (puros)
`src/lib/history/filters.ts`: `parseHistoryFilters(sp: Record<string,string|undefined>, today: string): HistoryFilters`

`HistoryFilters = { from, to, shift: Shift|null, channel: "venta"|"retiro"|"envio"|null, q: string }`

Reglas:
- Si las fechas no son válidas, si `hasta < desde` o si el rango supera 92 días, se usa hoy..hoy.
- `t` se lee con `parseShift`.
- Un `canal` desconocido se toma como null.
- `q` se recorta a 60 caracteres.

Test: `filters.test.ts`.

## Task 2: Consultas
`src/lib/history/queries.ts`: `listHistory(db, f: HistoryFilters, clock: ShiftClock): Promise<History>`

Devuelve:
- `rows: HistoryRow[]`, como máximo `HISTORY_LIMIT = 500`, ordenadas por created_at desc;
- `truncated`;
- `totals { orders, revenue, cash, transfer, deliveryFees, cancelled }`.

Cada fila trae:
- `items`: nombre, modificadores y nota;
- `events`: at, userName, from, to y note;
- `shift`;
- `attendedBy`: aprobó o cobró;
- `cadetName`.

Reusa `isMorningSql`, `shiftSql` y la regla de `CASH_AMOUNT` de Analíticas, exportada.

Test: `queries.int.test.ts`. Cubre:
- el rango;
- el turno, incluido lo vendido pasada la medianoche;
- el canal;
- la búsqueda por número y por nombre;
- los totales: excluyen cancelados y pendientes, y cuentan el pago dividido;
- los eventos con nombre de usuario;
- el tope.

## Task 3: Pantalla
Página y componentes:
- `src/app/(admin)/admin/historial/page.tsx`, con `requireSessionOrRedirect(["admin"])`;
- `_components/history-filters.tsx`, un formulario GET;
- `_components/history-table.tsx`.

Además:
- link «Historial» con `adminOnly`, después de Analíticas;
- se agrega «Historial» a `ADMIN_ONLY_SECTIONS` en `e2e/admin-encargado.spec.ts`.

Testids:
- `history-totals`, `history-row` (data-number), `history-detail`, `history-events`, `history-truncated`, `history-empty`.

e2e: `e2e/admin-historial.spec.ts`. Siembra pedidos en 2025-04-14 y cubre:
- los filtros;
- el detalle con los pasos;
- que el encargado no entra.

Guía del administrador: sección «Historial».
