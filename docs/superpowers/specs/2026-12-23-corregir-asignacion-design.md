# Corregir la asignación de cadetes — diseño corto

**Por qué:** la cocina no saca las tandas en el orden en que se asignaron y los cadetes se cambian entre ellos; una vez en En camino el sistema no dejaba corregir y el único camino era "No se pudo entregar" (que registra una entrega fallida que no pasó).

**Qué (opción A, elegida por el usuario):** en **En camino**, por tanda entera y por pedido suelto:
- **Cambiar cadete:** elegir otro cadete activo; los pedidos siguen En camino con el nuevo cadete. El efectivo a rendir pasa con ellos (se calcula por cadete sobre los pedidos en camino). Evento: `Cambio de cadete: Juan (antes: Pedro)` (de en_camino a en_camino: el reloj de En camino no se reinicia).
- **Volver a Listos:** deshace la asignación sin motivo de falla; vuelven a Listos · Delivery sin cadete. Evento: `Volvió a Listos (corrección de asignación)`.
- **Tanda editable también en En camino** (para dejar ordenado el número cuando un pedido cambia de recorrido). El resumen de tandas de Listos sigue contando solo preparación y listos.

En la pantalla se dice "Tanda", como ya figura en el despacho (el local le dice "recorrido").

**Quién:** los mismos que asignan (encargada de delivery, encargado, admin; `canAssign`), con la regla de sector de logística.

**Reglas:** todo o nada (si un pedido no está En camino, no se cambia ninguno); bloqueo cadete → pedidos por id, igual que asignar; cadete inactivo o eliminado → rechazo; si ya los lleva ese cadete → aviso.

**Enfoques:** A (cambiar + volver, por tanda y por pedido) — elegido; B (solo volver a Listos) — dos pasos para un cambio de cadete; C (solo cambiar) — no resuelve tandas que la cocina todavía no sacó.
