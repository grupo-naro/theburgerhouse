# Configurar esta PC — plan

**Spec:** docs/superpowers/specs/2026-12-24-configurar-esta-pc-design.md

### Task 1: generador del archivo
- Create `src/lib/stations/setup-script.ts`: `stationSetupScript({ token, stationName, serverUrl }): string` (tira si el
  token no tiene formato) y `stationSetupFilename(stationName): string` (`configurar-<slug>.cmd`).
- Unit test `setup-script.test.ts`: arranca con `@echo off`, sin BOM, CRLF, el token una sola vez, nombre escapado,
  servidor normalizado, token inválido rechazado, nombre de archivo ASCII.
- Windows-only test `setup-script.win.test.ts` que corre el `.cmd` con `BH_TEST_*`: éxito (cambia solo el token, se
  borra solo), falta config (no toca nada), otro servidor (no toca nada), check falla (restaura).

### Task 2: botón
- `TokenPanel` recibe `setup?: { stationName }` y muestra "Configurar esta PC" (descarga con Blob,
  `serverUrl = window.location.origin`). `StationCard` lo pasa. E2E en `admin-estaciones`: rotar → descargar → el
  archivo tiene el token nuevo y el nombre esperado.
- Guía `docs/ops/print-agent-install.md` §9 y guía del administrador.
