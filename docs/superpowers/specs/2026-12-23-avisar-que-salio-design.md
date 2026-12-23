# Avisar al cliente que salió el pedido — diseño corto

**Por qué:** no todos los clientes miran la página de seguimiento; quien despacha quiere avisarles por WhatsApp que el pedido salió, con un toque.

**Qué:** un botón "Avisar que salió" en cada pedido de delivery de /despacho, en las columnas **Listos · Delivery** y **En camino** (decisión del usuario: en las dos). Abre WhatsApp (`wa.me`) al número del cliente con el texto ya escrito; la persona toca Enviar.

- Texto fijo: `Tu pedido de The Burger House ya salió y va en camino 🛵` (sin saludo ni nombre, pedido del usuario).
- Sin número válido (menos de 8 dígitos, la misma regla que la caja) → no hay botón.
- Lo ve cualquiera que vea el despacho, aunque no pueda controlar el pedido: avisar no cambia el pedido.

**No-objetivos:** envío automático (API de WhatsApp Business: paga y con trámite); recordar "Avisado ✓" (requiere guardar en la base; se agrega si hay avisos repetidos).

**Enfoques:** (1) link `wa.me` con texto — elegido, igual que el link de la caja, sin servidor ni costo; (2) API de WhatsApp Business — descartado por costo y trámite; (3) marcar avisado en la base — descartado por ahora (YAGNI).

**Por dentro:** el pedido del despacho (`DispatchOrder`) suma `whatsapp`; el link se arma en `src/lib/despacho/notify.ts` reutilizando `whatsappHref`.
