# Mensaje «pedido en camino» editable — plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** the on-the-way WhatsApp text is a setting (default = the user's text), editable by admin and encargado.
**Spec:** `docs/superpowers/specs/2026-12-25-mensaje-en-camino-design.md`

## Review Focus
- Blank / whitespace-only message → default text in the link.
- Newlines and emojis survive into the wa.me link (encodeURIComponent).
- Encargado's save writes only `on_the_way_message`.
- A message over 500 characters → field error, nothing saved.

### Task 1: core
- [ ] `src/lib/despacho/notify.ts`: `DEFAULT_ON_THE_WAY_MESSAGE`; `onTheWayHref(whatsapp, message?)` (blank → default). Tests first.
- [ ] `src/lib/settings/index.ts`: field `onTheWayMessage` / key `on_the_way_message` (asText fallback); `getOnTheWayMessage(db)`.
- [ ] `schemas.ts` `onTheWayMessageInputSchema`; `admin.ts` `saveOnTheWayMessage(db, input)`; `form-data.ts` `onTheWayMessageFromForm`.
### Task 2: action + UI
- [ ] `saveOnTheWayMessageAction` (authorizeManager, invalidateSettings, "Mensaje guardado"); surface `managerAction`; int tests.
- [ ] `OnTheWayMessageForm` card on Ajustes for both roles.
- [ ] Board: `DispatchBoard` prop `onTheWayMessage` → context → `NotifyCustomerLink`; pages read `getOnTheWayMessage`.
### Task 3: e2e + docs
- [ ] despacho-flow default text; admin-encargado: encargado edits it and the link carries it (restore in finally).
- [ ] Guías (encargado, administrador, encargada delivery) + UAT. Full verification. Commit.
