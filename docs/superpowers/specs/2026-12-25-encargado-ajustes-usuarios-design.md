# Encargado en Ajustes y Usuarios — diseño corto

## Por qué
El encargado tiene que poder, sin depender del dueño: dar de alta/editar personal,
cambiar el tiempo estimado base que ve el cliente y pausar/reanudar la tienda online.

## Qué
Las mismas pantallas (Ajustes, Usuarios); cada rol ve lo suyo.

- **Ajustes**
  - Admin: igual que hoy.
  - Encargado: solo la tarjeta «Pedidos online» (pausar/reanudar) y una tarjeta
    «Tiempo estimado que ve el cliente» (retiro/delivery desde–hasta) con su propio Guardar.
    No ve ni puede guardar datos del local, alias/CBU, horarios, mensaje de cerrado,
    cierre del día ni PIN.
- **Usuarios**
  - Admin: igual que hoy.
  - Encargado: lista, alta, edición, contraseña, activar/desactivar y cerrar sesiones
    **solo de cajera, encargada de delivery y cocina**. Admins y encargados no aparecen;
    un id fuera de alcance responde «El usuario no existe»; el rol solo ofrece esos tres.
- **Menú**: el encargado ve también Usuarios y Ajustes.

No-objetivos: sin migraciones; Estaciones, Promoción, Nosotros y Analíticas siguen solo admin.
Anti-objetivo: que un encargado pueda darse más permisos o bloquear al admin.

## Enfoques
1. **Mismas pantallas filtradas por rol, con el límite en el servidor** (elegido por el usuario).
2. Pantalla nueva «Tienda» para el encargado — descartada por el usuario: quiere todo en Ajustes.
3. Abrir Ajustes completo al encargado — descartado: expondría alias/CBU y datos del local.

## Cómo (decidido)
- Ajustes: acción nueva `saveEstimatesAction` (admin + encargado) que escribe solo las cuatro
  claves de estimado; el interruptor de pedidos pasa a admin + encargado; `saveSettingsAction`
  y el PIN siguen solo admin.
- Usuarios: el núcleo (`src/lib/users/admin.ts`) recibe los roles que el actor puede manejar
  (`manageableRoles(role)`: admin = todos, encargado = cajera/encargada_delivery/cocina) y los
  impone en lista, lectura, guardado, activar y cerrar sesiones. Las acciones pasan a
  `authorizeManager` y derivan el alcance de la sesión, nunca del formulario.
