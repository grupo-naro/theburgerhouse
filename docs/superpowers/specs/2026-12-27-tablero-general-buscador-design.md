# Tablero general con buscador para la cajera y la encargada de delivery — diseño

**Fecha:** 2026-12-27

## Intención y por qué
En un día de demanda (p. ej. 80 pedidos) el personal necesita encontrar un pedido puntual al instante: llega un
cliente, la cocina avisa que el #30 está listo, o surgió un problema con uno que ya salió y quieren ver qué era.
Hoy cada pantalla (Mostrador, Llamadores, Gestión Delivery) muestra una parte y no hay buscador. El usuario
eligió un solo lugar con todos los pedidos: el «Tablero general», habilitado para la cajera y la encargada de
delivery, con una barra que filtra ahí mismo.

## Objetivos
- `/despacho` («Tablero general») se abre para **cajera** y **encargada_delivery** además de admin/encargado,
  y aparece en su menú.
- Muestra **todos** los pedidos de todos los canales:
  - **En aprobación** (franja nueva arriba),
  - los carriles de siempre (en preparación, listos, para retirar, en camino),
  - **Entregados y cancelados del día** (jornada actual).
- **Barra de búsqueda** arriba: número (`30`, `#30`) o parte del nombre (sin distinguir mayúsculas ni
  acentos). Filtra todo lo anterior en su lugar, con los botones de siempre. ✕ o Esc la vacían.
  Sin resultados: «No hay pedidos con «30».»

## No objetivos / anti-objetivos
- Mostrador, Llamadores y Gestión Delivery no cambian (sin buscador).
- No se relajan permisos: cada rol ve solo los botones que ya tiene; el servidor sigue decidiendo.
- Buscar no debe disparar alertas: al vaciar la barra, los pedidos que vuelven a verse **no** suenan ni
  parpadean como "nuevos listos" (anti-objetivo).
- No se busca en jornadas anteriores.

## Enfoques considerados
1. Buscador en cada pantalla — descartado: cada una ve una parte; el usuario prefirió un solo lugar.
2. **Elegido:** Tablero general para todos + buscador que filtra en el cliente lo ya cargado (responde al
   escribir, sin servidor nuevo para buscar).
3. Búsqueda en el servidor bajo demanda — innecesaria al volumen del local (~100 pedidos/día).

## Decisiones del usuario
- Habilitar el Tablero general para la cajera y la encargada de delivery.
- Incluir los en aprobación y los entregados/cancelados.

## Decisiones mías (a revisar)
- **Aprobación:** la cajera (y admin/encargado) aprueba/rechaza desde la franja con las mismas tarjetas de
  Mostrador (imprime en su estación). La **encargada la ve sin botones** («La aprueba la cajera»): hoy la regla
  es que la cajera aprueba todos los pedidos de la app y la PC de Delivery no imprime.
- **Entregados/cancelados del día:** aparecen **solo al buscar** (sin buscar, el tablero queda como hoy más la
  franja de aprobación), con las tarjetas de Recientes (Reimprimir para quien puede).
- **Estación:** igual que en sus pantallas: la cajera necesita una estación Mostrador, la encargada una de
  Delivery; sin estación → elegir estación.
- **Alertas:** en el Tablero general el aviso de pedido nuevo lo sigue dando la barra del personal (no se duplica).
- **Búsqueda:** número exacto o nombre del cliente / de quien recibe (contiene). Estado local de la página: no se
  pierde con las actualizaciones en vivo.
