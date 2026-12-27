# Guía de una página: Cajera / Mostrador

Para quien trabaja en una PC de **Mostrador** (Mostrador 1 a 4). Las capturas usan datos de prueba.

## Empezar el turno

1. Abrí la dirección del sistema en el navegador y entrá con **tu usuario y contraseña** (botón **Ingresar**).
2. En **"¿Dónde estás trabajando?"** tocá **tu estación** (por ejemplo "Mostrador 1"). Es la PC y la impresora de la que sale
   el papel. Si te equivocás de estación, usá **Cambiar estación** (arriba, debajo del nombre de la estación).
3. Arriba a la derecha mirá tres señales:
   - **"Impresora lista"** (verde): el programa de impresión de esta PC está conectado. **"Sin agente"** (rojo): no
     va a salir papel hasta que vuelva (ver "Si algo falla").
   - **"En vivo"**: la pantalla se actualiza sola. **"Reconectando…"** o **"Sin conexión"**: se cortó internet.
   - **Sonido**: tocá **Activar sonido** una vez por turno para que suene cuando entra un pedido web nuevo (el navegador lo exige).
4. A la izquierda tenés **Venta**, **Mostrador** (los pedidos de la app) y **Llamadores** (las ventas de mostrador), y además
   **Gestión Delivery** y **Rendición**: desde tu PC de Mostrador también podés manejar todo el delivery (ver
   "Manejar el delivery desde el mostrador").

## 1. Venta en el mostrador (pantalla **Venta**)

![Venta lista para cobrar](img/venta-cobrar.png)

1. Tocá un producto para sumarlo al **Ticket** (una unidad lista, sin cambios). Para quitar ingredientes o agregar
   extras tocá **Personalizar**, elegí y apretá **Agregar al ticket**. Buscá por nombre en **Buscar producto…** (atajo: tecla `/`).
2. En el ticket elegí el **método de pago**: **Efectivo**, **Transferencia** o **Dividido**. Con efectivo podés tocar el monto que te dan
   (**Justo $…** o un billete) y la pantalla muestra el **Vuelto**. **Dividido** es para el cliente que paga una parte por transferencia
   y el resto en efectivo: escribí cuánto transfirió (verificalo en el banco), la pantalla muestra **En efectivo: $…** y el vuelto se calcula
   sobre esa parte. El ticket dice las dos partes.
3. **Llamador (obligatorio)**: tocá el número en el teclado o usá **Siguiente libre**. Los llamadores ocupados aparecen
   en **En uso** (con el número de pedido); no se puede repetir uno en uso.
4. **Nombre del cliente (obligatorio)**: escribilo siempre; sin nombre no se puede cobrar. Aparece en la tarjeta de **Llamadores**, debajo del número.
5. Apretá **Cobrar e imprimir · $total** (atajo `Ctrl+Enter`). El botón te dice qué falta: "Agregá productos al ticket",
   "Escribí el nombre del cliente", "Elegí el método de pago", "Ingresá cuánto transfirió" (en Dividido), "Ingresá el llamador".
6. Aparece la confirmación con **Pedido #N** y **Llamador n**:

   ![Confirmación de la venta](img/venta-confirmacion.png)

   Tiene que decir **Impreso ✓** (salen **dos** papeles: primero el **ticket de cocina**, que llevás a la cocina, y después el **ticket del cliente**, con logo y "GRACIAS POR TU COMPRA"). Si dice
   **Esperando la impresora…** esperá unos segundos; si dice **Falló la impresión**, revisá papel/cable y apretá **Reimprimir**.
   Para la próxima venta apretá **Nuevo pedido** (o Enter).

> El **ticket de cocina** sale impreso en tu impresora, antes del ticket del cliente (número, MOSTRADOR/RETIRO, llamador, cada producto por unidad con sus cambios, la nota y la hora). **Vos marcás el pedido**: cuando la cocina avisa que está armado, apretá **Listo** en **Llamadores** (suena el aviso y el número pasa a "¡Listo!" en el **televisor del mostrador**, mirá la [Guía de cocina y del televisor](guia-cocina.md)), y **Entregado** cuando el cliente lo retira (el número sale del televisor). En el menú, **Pantalla** abre ese televisor en una pestaña nueva.

Otros atajos: `Alt+L` limpiar el ticket, `Esc` cerrar.

## 2. Seguir las ventas (pantalla **Llamadores**)

Tres columnas con las ventas de mostrador (las que cobraste en **Venta**), cada una con su **llamador** y el **nombre del cliente**. Los pedidos de la app no aparecen acá: están en **Mostrador**.

| Columna | Qué hacés |
| --- | --- |
| **En preparación** | Cuando esté lista la comida, tocá **Listo**. |
| **Listos · Mostrador / Retiro** | Llamá al cliente por el llamador y tocá **Llamar / Para retirar**. |
| **Para retirar** | Cuando el cliente retira, tocá **Entregado**. |

![Llamadores](img/mostrador-pedidos.png)

## 3. Pedidos de la app (pantalla **Mostrador**)

Acá llegan los pedidos de la app para aprobar (retiro y delivery). Una vez listos, los de delivery siguen en **Gestión Delivery**. Al entrar uno suena el
aviso (si activaste el sonido) y aparece un número rojo en el menú.

![Mostrador](img/retiro-en-local.png)

**Aprobar**

- **Efectivo**: apretá **Aprobar** ("el cobro queda pendiente": se cobra al entregar).
- **Transferencia**: **primero verificá en tu banco que la plata llegó**, tildá **"Verifiqué la acreditación del pago de $…"** y
  recién ahí se habilita **Aprobar y pagado**. Sin la tilde el botón no funciona.
- Al aprobar, **esta estación imprime el ticket de cocina y el ticket del cliente** (en ese orden) y el pedido pasa a **En preparación**.

**Rechazar**: **Rechazar** → elegí un motivo (**Sin stock**, **Zona sin cobertura**, **Pago no acreditado**, **Datos incompletos**) o
escribí uno (mínimo 3 letras) → **Rechazar pedido**. El cliente ve su pedido como cancelado, con ese motivo.

**Cancelar un pedido ya aprobado** (se equivocó la carga, el cliente se arrepintió, no hay stock): en la tarjeta del pedido (**En preparación**, **Listos** o **Para retirar**) tocá
**Cancelar pedido**, elegí un motivo (**Cliente canceló**, **Error de carga**, **Sin stock**, **No se pudo entregar**) o escribí uno (obligatorio, mínimo 3 letras) y confirmá con
**Cancelar pedido**. El pedido sale del tablero, **el llamador queda libre** y no se imprime nada más de ese pedido. La cancelación **no devuelve plata**: si ya se cobró,
el reintegro lo resolvés aparte con el cliente. Una venta ya **Entregada** no se puede cancelar. Sirve igual para anular una venta del mostrador cargada por error.

**Cambiar pago** (el cliente avisa por WhatsApp que paga distinto, por ejemplo "te transfiero $20.000 y el resto en efectivo"): en la tarjeta del pedido tocá
**Cambiar pago** y elegí **Efectivo**, **Transferencia** o **Dividido**. En **Dividido** escribí cuánto transfirió (tiene que ser menos que el total) y la pantalla
muestra lo que queda **en efectivo**. Para Transferencia y Dividido **primero verificá en el banco** y tildá **Verifiqué la transferencia de $…**; después **Guardar pago**.
Se puede mientras el pedido está **por aprobar**, **en preparación**, **listo** o **para retirar** (no en camino). En delivery, el ticket del cadete dice
**"Pagó por transferencia: $…"** y **"Efectivo: cobrar $…"** solo con lo que falta: si lo cambiás antes de aprobar sale así al aprobar; si ya estaba impreso, se
reimprime marcado **TICKET ACTUALIZADO**. En un retiro, al tocar **Entregado** te pide cobrar solo la parte en efectivo. El cliente no puede elegir pago dividido en la página.

**Retiros de la app en Listos**: apenas aprobás un pedido de la app **para retirar**, su tarjeta queda en **Listos · Mostrador / Retiro**
(no en **En preparación**), separada de los de delivery, con la etiqueta **En cocina** mientras se prepara. Cuando está, tocá **Listo** y
queda en el mismo lugar con **Llamar / Para retirar**. El cliente en su celular sigue viendo "En preparación" hasta que lo marcás listo.

**Asignar llamador** (pidió por la app para retirar y ya está en el local): buscá su pedido en **Mostrador** (en **Listos · Mostrador / Retiro**
o **Para retirar**), tocá **Asignar llamador**, dale un llamador (aparece sugerido el primero libre; podés escribir otro) y **Guardar llamador**.
La tarjeta pasa a mostrar el **llamador** grande y **Atendió: tu nombre** (queda el usuario con el que entraste, no hace falta escribirlo).
Si el número ya lo tiene otro pedido (de la app o de una venta), avisa **"El llamador N ya está en uso por el pedido #M"**. Si te equivocaste,
**Cambiar llamador**. El llamador queda libre cuando lo entregás o se cancela.

**Después**: **Listo** → **Llamar / Para retirar** → **Entregado** (igual que en Mostrador). Si el pedido era en **efectivo**, al
tocar **Entregado** aparece **"Cobrá $… antes de entregar"**: recibí la plata, tildá **Cobré $…** y apretá **Entregar pedido**.

**Reimprimir en preparación**: si un ticket no salió bien (papel, impresora), en la tarjeta **En preparación** tocá **Reimprimir** y elegí cuál
(**Ticket cliente**, **Ticket cocina**, y en delivery **Ticket delivery** o **Cliente + delivery**). Sale por la impresora de **tu** PC. Sirve para
pedidos de retiro y de delivery (en **Gestión Delivery** también lo tenés). La PC de Delivery no imprime, así que ahí no aparece.

**Recientes** (abajo): últimos pedidos con su estado y la marca de impresión (**Impresión: ok / pendiente / falló**) y el botón **Reimprimir**.

## 4. Manejar el delivery desde el mostrador (pantallas **Gestión Delivery** y **Rendición**)

Pensado para los turnos con poco personal, pero lo tenés siempre: **sin cambiar de estación**, desde tu PC de Mostrador hacés todo
lo que hace la encargada de delivery. Se usa igual que en su guía ([guía de la encargada de delivery](guia-encargada-delivery.md)):

- **Gestión Delivery**: marcar **Listo**, tildar pedidos y **asignarlos a un cadete**, armar **tandas**, corregir una asignación
  (cambiar de cadete o volver a Listos), marcar **Entregado** o **Devolver a despacho**, y **Cancelar** un pedido de delivery.
- **Rendición**: contar la plata que trae el cadete y **rendir** (si falta plata, escribís el motivo). En cada cadete, **Viajes de hoy**
  muestra con qué pedidos salió (cliente, dirección, cómo pagó y horarios), también de días anteriores.
- Mientras estás en esas pantallas, si entra un pedido nuevo de la app **igual te avisa** (sonido, número rojo en **Mostrador**
  y en la pestaña): andá a **Mostrador** para aprobarlo.
- Los tickets siguen saliendo por la impresora de **tu** PC de Mostrador.

## 5. Buscar un pedido (pantalla **Tablero general**)

En el menú, **Tablero general** muestra **todos** los pedidos juntos: los de la app (envío y retiro), las ventas de la **Venta**,
los que esperan aprobación y los que están en camino. Arriba está la barra **Buscar pedido: número o nombre**:

- Escribí el número (**30** o **#30**) o parte del nombre del cliente (**juan**, sin importar mayúsculas ni acentos).
  El tablero se filtra ahí mismo: queda solo ese pedido, en su lugar y con sus botones (**Aprobar**, **Listo**, **Asignar llamador**, **Reimprimir**...).
- Al buscar también aparecen los **entregados y cancelados de hoy** (abajo), por si un cliente pregunta por uno que ya salió.
- Para volver a ver todo, tocá la **✕** o apretá **Esc**.

## Modificar un pedido

Si el cliente te escribe por WhatsApp para cambiar algo, **no cargues un pedido nuevo**: modificá el mismo. Así hay un solo número, un solo envío y la cocina ve todo. Lo que se puede hacer depende de en qué punto está el pedido.

**Antes de aprobarlo** (pedidos de la app, en **Mostrador**, en la lista **Pendientes de aprobación**): tocá **Editar pedido** en la tarjeta.

1. Para sacar algo, tocá **Quitar** al lado de esa unidad (si te arrepentís, **Deshacer**). Para sumar algo, elegilo abajo, en **Agregar**.
2. Mirá el **Total nuevo** que aparece antes de guardar. El costo de envío no cambia.
3. Tocá **Guardar cambios**. El pedido tiene que quedar con al menos un producto: si no se va a hacer nada, usá **Rechazar**.
4. Si otra persona modificó el pedido mientras lo tenías abierto, al aprobar aparece **"El pedido cambió, revisalo antes de aprobar"**: la tarjeta se actualiza con los productos y el total nuevos (y en transferencia se destilda la verificación). Revisalo y volvé a aprobar.

**Con el pedido ya aprobado (En preparación)**: ya no se puede sacar ni cambiar lo que estaba, **solo agregar**. En la tarjeta tocá **Agregar productos** (en **Mostrador**, en la columna **En preparación** de la misma pantalla, o en **Llamadores** para las ventas de mostrador).

1. Elegí lo que se suma y tocá **Agregar al pedido**. Antes de guardar, el cuadro te dice cómo se cobra (y, salvo en transferencia, el **Total del pedido** con el adicional incluido):
   - **Venta de mostrador**: **"Cobrá $… ahora"**. Cobrale la diferencia al cliente en ese momento. Va directo a la cocina.
   - **Pedido web en efectivo**: **"Se cobra $… al entregar"**. Va directo a la cocina y se cobra junto con el resto cuando retira.
   - **Pedido web por transferencia**: **"Queda pendiente hasta confirmar la transferencia"**. La cocina todavía **no** lo ve. Pasale al cliente los datos de la cuenta por WhatsApp.
2. En la tarjeta aparece el **Adicional 1** (y 2, 3… si agregás más veces). Es el mismo pedido, con el mismo número.
3. Si era por transferencia, el adicional aparece como **"Adicional 1 · sin pagar"**. **Primero verificá en tu banco que llegó la plata**, tildá **Verifiqué la acreditación** y apretá **Confirmar adicional**: recién ahí se suma al total y se imprime en la cocina. Si el cliente se arrepiente, tocá **Cancelar adicional** (queda registrado, no se borra).
4. En la cocina sale un papel aparte que dice **ADICIONAL** con el número del pedido y **solo** lo agregado. Si el pedido es un delivery, también se vuelve a imprimir el ticket de delivery con el total nuevo.

> Si tocás **Listo** y quedaba un adicional **sin pagar**, se cancela solo y la pantalla avisa **"Se canceló el adicional sin pagar"**: el pedido sale sin eso. Si el cliente igual lo quiere, hacé un pedido nuevo.

**Desde Listo en adelante no se puede agregar nada** (tampoco a un pedido cancelado): hacé un pedido nuevo. Si un producto se quedó **sin stock**, no te deja agregarlo y aparece como "Sin stock".

**Si el papel del adicional no sale**: en el cuadro rojo de impresión fallida aparece **Reimprimir adicional 1** (con el número de ese adicional). Revisá el papel y apretalo.

El cliente ve todo en **Tu pedido**: los productos agregados ya cobrados suman al total, y lo que falta pagar figura aparte como **Adicional pendiente de pago**.

## Avisar una demora

Si la cocina se atrasa o pasa algo (se pinchó el delivery, falta un ingrediente), podés avisar una demora desde el botón **Demora** de la
barra de arriba (dice **Sin demora** o **+10 min**). Hay dos clases:

- **Automática**: el sistema calcula solo la espera según los pedidos en preparación. No hacés nada; la ves en el panel como "Estimación automática".
- **Manual**: la activás vos y se **suma** a la automática. Los clientes ven una espera más larga.

**Activar**: tocá **Demora**, elegí los minutos extra (**+5** a **+60**), escribí el **motivo** y apretá **Activar demora**. Si ya había una,
la nueva la reemplaza.
**Desactivar**: tocá **Demora** y **Desactivar demora**. Queda registrado quién la activó y quién la sacó.

El **motivo es interno**: lo ve solo el personal, nunca el cliente.

## Bebidas sin stock

En tus pantallas no hay stock (ni la pantalla **Stock** ni la franja de faltantes: eso lo manejan el encargado y el administrador). Lo único que vas a ver: una bebida que se quedó sin stock figura **"sin stock"** en **Venta** y no se puede agregar; vuelve sola cuando el encargado repone.

## Si algo falla

| Qué pasa | Qué hacés |
| --- | --- |
| Cuadro rojo **"1 impresión falló"** | Revisá papel, tapa, cable y que esté prendida; apretá **Reimprimir**. |
| No salió un ticket y no hay cuadro rojo | **Recientes** → **Reimprimir** en ese pedido → **Ticket cliente** (o **Ticket cocina** si lo que falta es el de cocina). |
| Sale dos veces | Si reimprimiste "por las dudas", es lo esperado. Si pasa solo, avisá al soporte. |
| **Sin agente** | Esperá 6 minutos (se recupera solo). Si sigue, avisá al soporte. Mientras: reimprimí en otra estación. |
| **Sin conexión** / no carga nada | Seguí con el **plan de contingencia** (pedidos a mano en el block): `docs/guias/plan-contingencia.md`. |

**Importante:** una transferencia **nunca** se aprueba sin ver la plata. Si dudás, **Rechazar → Pago no acreditado**.
