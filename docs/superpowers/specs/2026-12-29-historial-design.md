# Historial de ventas (admin) — diseño corto

**Pedido:** una pantalla nueva en Administración, «Historial», con todas las ventas. Cada una muestra:
- cliente, qué pidió y monto;
- cómo pagó;
- quién atendió en mostrador, o quién gestionó y entregó en delivery.

Se filtra por fechas y por turno.
**Decidido por el usuario:** solo el administrador, sin el PIN de Analíticas.

## Intención
El dueño quiere revisar qué se vendió, cuánto ingresó en efectivo y en transferencia, y quién hizo cada paso de cada pedido, sin pedirle nada a las cajeras.

## Objetivos
- `/admin/historial` es solo para el admin. No lleva PIN. El link va en el menú de Administración, después de Analíticas.
- **Filtros** (GET, la URL manda; por defecto, el día de hoy):
  - desde / hasta (máximo 92 días);
  - turno: Todo, Mañana o Tarde, con el mismo corte que Analíticas (`shift_change`);
  - canal: Todos, Venta (mostrador), App retiro o App envío;
  - búsqueda: un número exacto (`30` o `#30`) o parte del nombre del cliente, sin distinguir mayúsculas.
- **Fila por pedido:**
  - número, fecha y hora, turno, cliente, canal y estado;
  - total y pago: Efectivo, Transferencia o Dividido con los dos montos;
  - «Atendió»: quién aprobó o cobró; en delivery, el cadete.
- **Detalle desplegable (`<details>`, sin JS):**
  - productos con sus modificadores y notas;
  - la dirección, si es delivery;
  - la lista de pasos (`order_events`): hora, quién y qué; si no hay usuario, «Cliente».
- **Totales de lo filtrado:** pedidos válidos, facturación sin envío, efectivo y transferencia. Usan la misma regla que Analíticas, `CASH_AMOUNT`, sin contar los cancelados ni los pendientes de aprobación. Además se muestran los envíos y la cantidad de cancelados.
- La lista muestra como máximo 500 pedidos, del más nuevo al más viejo. Si hay más, aparece un aviso. Los totales cuentan siempre todo lo filtrado.

## Fuera de alcance
- Exportar.
- Editar pedidos desde acá.
- Paginación.
- Acceso del encargado.

## Enfoques considerados
1. **Página de servidor con consultas SQL nuevas en `src/lib/history/`** (elegido): sigue el mismo patrón que Analíticas, no lleva estado de cliente y los filtros quedan en la URL.
2. **Reutilizar `PeriodBar` de Analíticas:** se descartó porque trae la comparación con el período anterior, que acá no sirve, y sus links apuntan a Analíticas.
3. **Tabla con JS y carga por API:** es más compleja y no aporta nada para un uso de lectura.

## Decisiones mías
- Por defecto se muestra hoy.
- El tope de 500 filas y los 92 días.
- La búsqueda no ignora tildes: usa ILIKE, no unaccent.
- Lo pendiente de aprobación aparece en la lista pero no suma en los totales.
