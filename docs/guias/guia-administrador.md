# Guía de una página: Administrador

El administrador entra con su usuario y cae en **Administración**. En el menú lateral de las pantallas de staff también ve **todas**
las pantallas de trabajo: **Venta**, **Mostrador**, **Retiro en local**, **Gestión Delivery**, **Rendición**, y dos vistas
generales: **Vista general** (`/caja`) y **Tablero general** (`/despacho`). El administrador **no** está limitado por sector.

## Menú de Administración

**Analíticas · Historial · Menú · Modificadores · Cadetes · Stock · Usuarios · Estaciones · Promoción · Ajustes**. (El **encargado** ve Menú, Modificadores, Cadetes y Stock, y una parte de **Usuarios** —solo cajeras, encargadas de delivery y cocina— y de **Ajustes** —solo pausar/reanudar pedidos, el tiempo estimado y el mensaje de pedido en camino—. No ve Estaciones, Promoción, Nosotros, Analíticas ni Historial.)

### Ajustes (`/admin/ajustes`)

![Ajustes](img/admin-ajustes.png)

- **Pedidos online**: **Pausar pedidos** / **Reanudar pedidos**. Pausado, la tienda muestra el cartel "Por el momento no estamos tomando
  pedidos" con los **Horarios**, y no se pueden crear pedidos web nuevos. Úsalo para cerrar el local o frenar una avalancha.
  (La casilla **Recibiendo pedidos online** abajo hace lo mismo; recordá **Guardar ajustes** si la cambiás ahí.)
- **Datos del local**: nombre, dirección, teléfono, WhatsApp (con código de país, ej. 5491155551234), **Horarios** (texto libre).
- **Pago por transferencia**: **Alias** y **CBU / CVU** (22 dígitos). Es lo que ve el cliente al elegir transferencia.
- **Envío y pedidos**: **Costo de envío ($)**, en pesos enteros (0 = sin cargo). **Cierre del día de trabajo**: la hora (Buenos Aires, por defecto **06:00**) en la que
  el número de pedido vuelve a 1. Una venta de las 23:50 y otra de las 00:05 son del mismo día de trabajo; el número reinicia recién a la hora de cierre.
  Cambiarlo no renumera pedidos ya hechos.
  **Cambio de turno**: la hora (por defecto **17:00**) en la que termina el **turno mañana** y empieza el **turno tarde**. Analíticas separa
  las ventas ahí: mañana = desde el cierre del día hasta el cambio; tarde = desde el cambio hasta el cierre (lo vendido pasada la medianoche
  es del turno tarde de ese día). Tiene que ser distinta del cierre del día. Vale también para las ventas viejas.

- Terminá con **Guardar ajustes**.
- **Mensaje de pedido en camino** (tarjeta aparte, con su botón **Guardar mensaje**; también la ve el encargado): el WhatsApp que se le abre al cliente con **Avisar que salió**. Viene con el mensaje del local ("TU PEDIDO ESTÁ EN CAMINO🛵 …"); hasta 500 caracteres, con emojis y saltos de línea. Vacío = vuelve el de fábrica.

### Promoción (`/admin/promocion`)

Una imagen publicitaria (ej. "EDICIÓN ESPECIAL HALLOWEEN") que se abre como ventana cuando un cliente entra a la tienda. Hay **una sola** promoción.

- **Imagen**: JPG, PNG o WebP, hasta 5 MB (igual que las fotos de productos). Se muestra **entera**, sin recortar. **Quitar imagen** y subir otra la reemplaza.
- **Título** (opcional, hasta 120 caracteres): aparece arriba de la imagen.
- **Activa**: el interruptor manual. Destildada, no se muestra aunque tenga fechas.
- **Desde / Hasta** (opcionales, hora de Buenos Aires): la promoción aparece desde el inicio y deja de aparecer al llegar el fin. El fin tiene que ser posterior al inicio. Sin fechas, se muestra mientras esté **Activa**.
- Terminá con **Guardar promoción**. Los cambios se ven en la tienda de inmediato para quien entre; el inicio y el fin se cumplen al minuto.
- A cada cliente se le muestra **una vez por visita** (al abrir la tienda en una pestaña) y solo en la pantalla principal de la tienda: no aparece en el carrito, el checkout ni el seguimiento del pedido. Si cambiás la promoción, la vuelve a ver aunque ya haya visto la anterior.

### Estaciones (`/admin/estaciones`)

![Estaciones](img/admin-estaciones.png)

- Una estación por PC: **Mostrador 1 a 4** y **Delivery 1 a 5**. **Nueva estación**: **Nombre**, **Tipo** (Mostrador / Delivery), **Crear estación**.
  El tipo decide qué pedidos ve y dónde se imprime: no lo cambies a la ligera. Las estaciones no se eliminan; se pueden **Renombrar**.
- **Generar token** (o **Rotar token**): el token se muestra **una sola vez** ("Guardalo ahora"). Copialo y cargalo en el instalador de la PC
  (`docs/ops/print-agent-install.md`). Rotar corta al instante el agente anterior. **No lo mandes por chat.**
  Si estás en la PC de la impresora de esa estación, tocá **Configurar esta PC** en el mismo panel: se descarga un
  archivo; abrilo con doble clic, tocá **Sí** cuando Windows pida permiso y esperá el **LISTO** (carga el token,
  reinicia la impresión y se borra solo).
- Cada estación muestra si el agente está conectado o **Nunca conectada**.

### Usuarios (`/admin/usuarios`)

![Usuarios](img/admin-usuarios.png)

Una cuenta por persona: **Nombre**, **Usuario** (3 a 40 caracteres, minúsculas), **Rol** (cajera / encargada de delivery / **cocina** / **encargado** / administrador) y
**Contraseña** (mínimo 8). Desde la lista: **Desactivar** una cuenta (por ejemplo, quien hoy no vino a trabajar, o quien se va), **Cerrar sesiones de <usuario>**; al editar, **Nueva contraseña**
(cierra sus sesiones). **Desactivar no cierra la sesión**: sus pantallas muestran "Tu usuario se encuentra desactivado" y no puede hacer nada; si intenta entrar con su contraseña ve el mismo mensaje. Al tocar **Activar**, su pantalla vuelve sola a su panel (en menos de 10 segundos, con la misma estación). Para alguien que deja de trabajar en el local: **Desactivar** y además **Cerrar sesiones**. Siempre tiene que quedar al menos un administrador activo. La cajera solo puede elegir estaciones de Mostrador y la
encargada solo de Delivery. El rol **Cocina** es el login del **televisor del mostrador**: no usa estación, entra directo a `/pantalla` (los números de pedido en preparación y listos), con sesión de 400 días, y no ve cobros ni ninguna otra pantalla (si abre otra URL, vuelve al televisor). Cómo dejarlo en modo kiosco: [Guía de cocina y del televisor](guia-cocina.md).

#### Crear usuario Encargado

1. **Usuarios → Nuevo usuario**: **Nombre**, **Usuario**, **Contraseña** (mínimo 8).
2. **Rol**: **Encargado**. No lleva estación: opera en cualquier sector, como vos. En Usuarios maneja solo cajeras, encargadas de delivery y cocina (no puede crear ni tocar administradores ni encargados); en Ajustes solo pausa/reanuda los pedidos, cambia el tiempo estimado y el mensaje de pedido en camino.
3. **Crear usuario**. Pasale la guía [guia-encargado.md](guia-encargado.md): el primer día él carga el stock inicial.

### Stock (`/admin/stock`)

Vos y el encargado cargan la rendición de materia prima, los ingresos y los artículos (**Resumen · Rendición de materia prima · Reponer stock · Artículos · Historial**). Las bebidas se descuentan solas y se pausan en cero; ver [guia-encargado.md](guia-encargado.md). Vos y el encargado ven la franja **Productos faltantes de stock** y la pantalla **Stock** del menú del personal; la cajera y la encargada de delivery **no ven stock** (ni la franja ni la pantalla).

**Rendición de materia prima** (reemplaza al "Consumo del día"): al terminar cada día se carga **una sola vez** lo que se usó de cada materia prima y se toca **Cerrar el día** → **Confirmar cierre** (se puede cargar a la mañana siguiente eligiendo la fecha de ayer). Para ver qué se usó un día, en la misma pantalla, **Rendiciones cerradas**: aparecen los dos últimos días cerrados y con **Ver un día** abrís cualquier otro (fecha, quién la cerró y a qué hora, y artículo / cantidad / unidad). Si hubo un error se corrige desde el **Historial** de ese día (**Corregir en el Historial**): la rendición muestra la cantidad corregida y la edición queda registrada con quién, cuándo y el valor anterior. Un día cerrado no se reabre. Mientras la de **hoy** no esté cerrada, vos y el encargado ven arriba de Administración el aviso "Todavía no se cerró la de hoy" con el enlace **Cargar la rendición**. Los consumos cargados antes con el viejo "Consumo del día" siguen en el Historial, pero no figuran como rendiciones.

### Cadetes (`/admin/cadetes`)

**Nuevo cadete**: **Nombre**, **Teléfono** (opcional), **Cadete activo (se puede asignar a pedidos)**. No tienen acceso al sistema: la encargada registra por ellos.

### Menú y Modificadores

Ver `docs/guias/carga-del-menu.md` (paso a paso, con capturas).

**Sugerir antes de confirmar**: en el formulario del producto, tildá esta opción para que aparezca como sugerencia cuando el cliente toca **Continuar con el pedido** en el carrito (ideal para bebidas, papas o merchandising que la gente no suele ver). Se muestran hasta 6, en el orden de la carta, sin los que el cliente ya tiene en el pedido; solo una vez por visita y sin interrumpir si no hay ninguno. Un producto pausado o agotado nunca se sugiere.

## Avisar una demora

Si la cocina se atrasa o pasa algo (se pinchó el delivery, falta un ingrediente), podés avisar una demora desde el botón **Demora** de la
barra de arriba (dice **Sin demora** o **+10 min**). Hay dos clases:

- **Automática**: el sistema calcula solo la espera según los pedidos en preparación. No hacés nada; la ves en el panel como "Estimación automática".
- **Manual**: la activás vos y se **suma** a la automática. Los clientes ven una espera más larga.

**Activar**: tocá **Demora**, elegí los minutos extra (**+5** a **+60**), escribí el **motivo** y apretá **Activar demora**. Si ya había una,
la nueva la reemplaza.
**Desactivar**: tocá **Demora** y **Desactivar demora**. Queda registrado quién la activó y quién la sacó.

El **motivo es interno**: lo ve solo el personal, nunca el cliente.

## Modificar un pedido

Cuando un cliente pide un cambio por WhatsApp, el personal modifica **el mismo pedido** (un solo número, un solo envío). Vos podés hacerlo en cualquier sector, en las pantallas de trabajo (**Retiro en local**, **Gestión Delivery** y **Mostrador**), donde tenés los mismos botones que la cajera y la encargada. **Vista general** y **Tablero general** son para supervisar y no tienen esos botones. Las reglas:

- **Antes de aprobar** (lista de pendientes en **Retiro en local**, pestaña **Por aprobar** en **Gestión Delivery**): **Editar pedido** permite quitar y agregar productos libremente. Se recalcula el total; el **envío no cambia**. No puede quedar sin productos.
- **En preparación**: solo **Agregar productos** (no se saca ni se cambia lo que la cocina ya tiene). Cada agregado es un **Adicional 1, 2…** del mismo pedido.
  - **Efectivo** y **ventas de mostrador**: el adicional va directo a la cocina y se cobra al entregar (mostrador: en el momento).
  - **Transferencia**: queda **sin pagar** hasta que quien atiende verifica la acreditación y toca **Confirmar adicional**. Mientras tanto no suma al total, no descuenta stock ni cuenta para la demora automática, y la cocina no lo ve.
- Al confirmarse sale un ticket de cocina aparte que dice **ADICIONAL** con solo lo agregado (y, en delivery, se reimprime el ticket de delivery con el total nuevo). El descuento de stock de bebidas se hace en ese momento; un producto pausado o sin stock no se puede agregar.
- Si el pedido pasa a **Listo** con un adicional sin pagar, se cancela solo (con aviso). Desde **Listo** en adelante y en pedidos cancelados no se puede agregar nada.
- Si se cancela el pedido, el stock de lo agregado vuelve junto con el del resto, y los adicionales sin pagar se cancelan.
- Queda registrado quién modificó o agregó qué y cuándo (historial del pedido). Nada se borra.
- Pueden hacerlo la cajera (en su PC de Mostrador, retiro y delivery), la encargada de delivery (delivery), el encargado y vos. El usuario del televisor (**Cocina**) no puede.

Detalle de uso: [cajera](guia-cajera-mostrador.md) y [encargada de delivery](guia-encargada-delivery.md).

## Analíticas por turno

En **Analíticas** (con el PIN), debajo del período elegí **Todo**, **Turno mañana** o **Turno tarde**: todos los números de la pantalla
(facturación, pedidos, productos, día × hora, vendedoras) pasan a ser de ese turno. El bloque **Por turno** muestra cada día del período con
los dos turnos lado a lado (facturación, cantidad de pedidos y cuánto entró en **efectivo** y por **transferencia**); un turno en el que no
se vendió nada dice **No trabajó**. En **Vendedoras**, cada una tiene además las columnas **Efectivo** y **Transferencia** (un pago
dividido suma cada parte donde corresponde; el envío no cuenta, es del cadete).

## Historial de ventas

**Administración → Historial** (solo el administrador, sin PIN) lista todos los pedidos, del más nuevo al más viejo.

- **Filtros:** Desde / Hasta (hasta 92 días), **Turno** (Todo, mañana o tarde, con el horario de Ajustes), **Canal** (Venta de mostrador, App retiro, App envío) y **Buscar** por número (`30` o `#30`) o por nombre del cliente. **Hoy** vuelve al día actual.
- **Arriba, los totales de lo filtrado:** pedidos, facturación sin envío, efectivo y transferencia (la misma cuenta que Analíticas; no suman los cancelados ni los pendientes de aprobación), más los envíos y la cantidad de cancelados.
- **Cada pedido** muestra fecha y hora, turno, cliente, canal, estado, total, cómo pagó y **siempre los dos montos: «Efectivo $ … · Transf. $ …»** (aunque uno sea $ 0), y quién lo atendió; en los envíos, también el cadete.
- **Ver detalle** abre qué pidió (con sus cambios y notas), la dirección y la lista de pasos: hora, quién y qué hizo (aprobó, asignó llamador, lo mandó con el cadete, lo entregó o canceló…). «Cliente» es un paso que hizo el cliente desde la app.
- Se muestran hasta 500 pedidos; si hay más aparece un aviso (los totales cuentan todos): acotá las fechas.

## Controles del día a día

- **Abrir / cerrar el local para pedidos web**: Ajustes → **Pausar pedidos** / **Reanudar pedidos**.
- **Bebida sin stock**: se pausa sola al llegar a cero y vuelve al reponer (Stock → **Reponer stock**).
- **Producto agotado**: Menú → **Desactivar** en la fila del producto (deja de verse en la tienda; **Activar** lo vuelve).
- **Impresión**: en **Estaciones** ves si cada agente está conectado; si una PC no imprime, `docs/ops/runbook.md` sección 5.3.
- **Supervisar**: **Vista general** y **Tablero general** muestran todos los sectores a la vez.

## Cosas que NO se hacen desde el sistema (pedir al soporte técnico)

Deploy y rollback, backups y restauración, cerrar todas las sesiones, etiquetar y desplegar una versión, certificados: `docs/ops/runbook.md`.
