# Turnos en Analíticas — diseño corto

**Fecha:** 2026-12-29

## Intención
La dueña quiere ver las ventas separadas en **turno mañana** y **turno tarde** (el local trabaja en dos turnos; hay
días que a la mañana no abren y eso debe leerse "No trabajó", no "$0"), y por vendedora cuánto facturó y **cómo le
entró**: efectivo y transferencia. Después vendrá el Historial, que reutiliza los turnos.

## Decisiones del usuario
- Turnos por **horario fijo editable en Ajustes**.

## Decisiones mías
- Ajuste nuevo **«Cambio de turno»** (`shift_change`, HH:MM Buenos Aires, por defecto **17:00**), junto a «Cierre del
  día de trabajo» en Ajustes → Pedidos (solo admin, como ese campo). Mañana = desde el cierre del día (06:00) hasta el
  cambio; tarde = desde el cambio hasta el cierre del día siguiente. Debe ser distinto del cierre.
- El turno de un pedido sale de su **hora de creación** (Buenos Aires). Vale también para los pedidos viejos.
- **Analíticas:** selector **Todo / Mañana / Tarde** en la barra de período (parámetro `t`); filtra todos los bloques
  (KPIs y comparación, hamburguesas, top, mapa de calor, vendedoras).
- Bloque nuevo **«Por turno»**: una fila por día del período (más reciente primero, máx. 62 días), con Mañana y Tarde:
  pedidos, facturación, efectivo, transferencia; un turno sin pedidos dice **«No trabajó»**. Fila de totales.
- **Vendedoras:** columnas nuevas **Efectivo** y **Transferencia** (suman la facturación).
- Reparto efectivo/transferencia sobre lo que factura el local (total − envío, igual que hoy):
  efectivo = pedido en efectivo → `max(total − transferido − envío, 0)`; transferencia = el resto.
- Bloqueado (sin PIN): el bloque «Por turno» aparece con el mismo candado que los demás.
