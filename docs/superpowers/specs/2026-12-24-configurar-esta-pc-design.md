# Configurar esta PC (token de estación sin PowerShell) — diseño

**Por qué:** el cliente rotó por error el token de la Estación 1 y el agente quedó desconectado. Cargar el nuevo
pedía PowerShell como administrador (`install.ps1 -Force` o editar `config.json`), cosa que el cliente no sabe hacer, y
no hay acceso remoto: había que viajar al local.

**Qué:** en Admin → Estaciones, después de generar o rotar un token, el panel del token nuevo ofrece
**"Configurar esta PC"**: descarga `configurar-<estación>.cmd` armado en el navegador con el token adentro. En la PC de
esa estación: doble clic → "¿Permitir cambios?" → Sí. El archivo:

1. Se eleva solo (UAC) si no corre como administrador.
2. Frena sin tocar nada si falta `C:\BurgerHouseAgent\config.json` (agente no instalado) o si su `SERVER_URL` no es el
   servidor desde el que se descargó.
3. Cambia SOLO `STATION_TOKEN` en `config.json` (impresora, ancho, código, carpeta: iguales; el ACL del archivo se
   conserva).
4. Detiene el agente, corre `print-agent check`; si falla, restaura el `config.json` anterior y explica por qué.
5. Arranca la tarea `BurgerHouseAgent` y espera "Agente conectado" (30 s).
6. Se borra solo al terminar (el token no queda en Descargas).

## Approaches
- **A (elegida): archivo `.cmd` descargable armado en el navegador.** Sin cambios en el servidor ni en el agente; sirve
  hoy para la Estación 1. Windows puede avisar "Windows protegió su PC" la primera vez.
- B: rotación con traspaso automático al agente conectado. Requiere instalar un agente nuevo en cada PC (visita) y no
  sirve para una estación ya desconectada. Queda para más adelante.

## Decisiones del builder
- Un `.cmd` (doble clic) con el script de PowerShell al final del mismo archivo (se lee a sí mismo), sin BOM y con CRLF.
- El token se valida en el navegador (`bhst_` + 43) antes de armar el archivo; el nombre de la estación se escapa.
- Ganchos solo para pruebas por variables de entorno `BH_TEST_*` (carpeta, node, sin elevar, sin tarea).

Aprobado por el usuario el 2026-12-24 ("armá el botón configurar esta PC").
