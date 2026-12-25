# La cajera gestiona el delivery — plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use `- [ ]`.

**Goal:** a cajera at a Mostrador station does all delivery work (logistics + Rendición) besides her counter work.
**Architecture:** the sector rule exempts the cajera at a Mostrador station; role lists, board capabilities, nav and
the workspace guard follow. **Spec:** `docs/superpowers/specs/2026-12-25-cajera-gestiona-delivery-design.md`

## Global Constraints
- Cajera still needs a Mostrador station; never allowed at a Delivery station.
- encargada_delivery, encargado, admin, cocina unchanged. No migration.

## Review Focus
- Cajera without a station on /delivery or an action → pick station / STATION_REQUIRED.
- Cajera at a Delivery station (stale cookie) → still WRONG_SECTOR / "Cambiar estación".
- Cajera on Gestión Delivery still gets the new-app-order alert.
- encargada_delivery still refused counter content work.

### Task 1: sector rule + workspace guard
Files: `src/lib/orders/sector.ts`, `src/lib/orders/sector.test.ts`, `src/lib/auth/workspace.ts`
- [ ] Test: `actorSectorFor("cajera","mostrador")` → `{ok:true, sector:null}`; `workspaceAllowed(role, stationKind, sector)`:
  managers true; cajera+mostrador → both sectors; encargada_delivery+delivery → delivery only; mismatch false. Watch fail.
- [ ] Implement `workspaceAllowed(role: Role, stationKind: StationKindName, sector: Sector): boolean`; `requireWorkspace` uses it.

### Task 2: roles, capabilities, nav, shell
Files: `src/lib/despacho/roles.ts`(+test), `src/lib/caja/nav.ts`(+test), `despacho/actions.ts`, `delivery/rendicion/actions.ts`,
`delivery/rendicion/page.tsx`, `components/staff/sector-workspace-page.tsx`, `src/lib/security/surface.ts`
- [ ] Tests first: cajera caps = FULL; nav cajera = Venta, Mostrador, Llamadores, Gestión Delivery, Rendición, Pantalla.
- [ ] Add `cajera` to ASSIGN_ROLES, SETTLE_ROLES, the delivery page roles and surface DELIVERY; shell alert stays on for the cajera on /delivery.
- [ ] Int tests (despacho, rendicion actions): flip the "cajera refused" cases to "cajera allowed at Mostrador"; keep no-station refusal.
- [ ] `UPDATE_SURFACE_DOC=1 pnpm test:security`.

### Task 3: e2e + docs
- [ ] Update e2e specs that assert the cajera is kept out of delivery; add a cajera test: assigns a cadet, delivers, settles.
- [ ] Guía de la cajera + UAT. Full verification (tsc, lint, unit, security, int, e2e). Commit.
