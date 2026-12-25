# Encargado en Ajustes y Usuarios — plan

**Goal:** el encargado ve y usa, dentro de Ajustes y Usuarios, solo lo suyo.
**Spec:** docs/superpowers/specs/2026-12-25-encargado-ajustes-usuarios-design.md

## Global Constraints
- Límite en el servidor, nunca solo en la UI; alcance derivado de la sesión.
- Roles que maneja el encargado: `cajera`, `encargada_delivery`, `cocina`.
- Fuera de alcance = «El usuario no existe» (no revela que existe).
- Sin migraciones. Registrar cambios en `src/lib/security/surface.ts` y regenerar el doc.

## Review Focus
- Encargado editando un usuario propio de su alcance y cambiándole el rol a admin/encargado → rechazado.
- Encargado enviando a mano `saveSettingsAction` → rechazado (solo admin).
- Encargado desactivando/cerrando sesiones de un admin por id → «El usuario no existe».
- Admin sigue viendo y guardando todo igual.

### Task 1: núcleo de usuarios con alcance
- `src/lib/users/scope.ts`: `manageableRoles(role: Role): readonly Role[]` + unit test.
- `src/lib/users/admin.ts`: `listUsers`, `getUserForAdmin`, `saveUser`, `setUserActive`,
  `revokeAllSessionsForUser` aceptan `roles?: readonly Role[]` (ausente = todos) y lo imponen.
- Int tests en `src/lib/users/admin.int.test.ts`.

### Task 2: núcleo de estimados
- `src/lib/settings/schemas.ts`: `estimatesInputSchema` (mismas reglas que hoy).
- `src/lib/settings/admin.ts`: `saveEstimates(db, input)` escribe solo las 4 claves. Int test.

### Task 3: acciones, páginas, menú, superficie
- Usuarios: acciones con `authorizeManager` + `manageableRoles`; páginas admiten encargado y pasan alcance; formulario recibe roles.
- Ajustes: `saveEstimatesAction`, interruptor en zona manager; página muestra al encargado solo las dos tarjetas.
- `admin-nav.tsx`: Usuarios y Ajustes visibles para el encargado.
- `surface.ts` + doc; int tests de acciones; e2e `admin-encargado.spec.ts`.
- Verificar: unit, security, int, lint, tsc, e2e completo.
