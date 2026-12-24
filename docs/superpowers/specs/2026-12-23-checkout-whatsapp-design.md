# Checkout → WhatsApp con el pedido — diseño corto

**Por qué:** el local quiere que cada pedido web también llegue como conversación de WhatsApp con todos los datos (decisión del usuario: "sí o sí redirige a WhatsApp").

**Qué:** al confirmar el pedido en el checkout, el pedido se crea como hoy y el cliente es llevado directo a `wa.me/<número del local>` con el mensaje armado; el cliente toca Enviar. Volver atrás lo deja en su página de seguimiento.

Mensaje (sin número de pedido, igual que el mensaje de consulta):
```
¡Hola! Hice un pedido por la web 🍔

*Nombre:* <nombre completo>
*Entrega:* Delivery | Retiro en el local
*Dirección:* … / *Entre calles:* … / *Indicaciones:* …   (solo delivery, cada una si está)

*Pedido:*
• 2x Producto (Mod 1, Mod 2) — $ 17.000
  Nota: …

*Total:* $ …
*Envío:* aparte, según la zona   (solo delivery)
*Pago:* Efectivo | Transferencia

*Seguí tu pedido:* <origen>/pedido/<token>
```

**Reglas:** los datos salen del pedido guardado (precios del servidor), no del carrito. Si el local no tiene WhatsApp cargado → va a la página de seguimiento como hoy.

**Enfoques:** (1) redirigir directo a wa.me — elegido por el usuario; (2) botón grande en la página de seguimiento — descartado por el usuario; (3) envío automático por API de WhatsApp Business — descartado (pago y trámite; el cliente igual escribe desde su número).

**Por dentro:** el action devuelve `storeWhatsapp` + `message` (datos del pedido); el cliente arma el link con `location.origin` (función pura `checkoutWhatsappLink`), reemplaza la entrada del historial por `/pedido/<token>?nuevo=1` y navega a WhatsApp.
