# RUTA · Registro Único de Traslados a Agencias

Cuatro páginas separadas. Ninguna enlaza a otra, y el permiso lo revisa el servidor, no solo la pantalla.

| Página | Quién | Qué existe ahí | Cómo entra |
|---|---|---|---|
| `guias.html` | Mercadeo | Tracking, Nueva guía, Envío masivo, y "Mis datos" (nombre, área, cadena) | Correo + código |
| `bodega.html` | CEDIS | Un botón: Escanear | QR de acceso, una vez por equipo |
| `agencia.html` | Jefe de agencia | Un botón: Recibir (con foto) | Correo de la agencia + código, cada 90 días |
| `admin.html` | Solo el dueño del Google Sheet | Agencias, personas, accesos de bodega | Su correo + código |

**Escaneo automático.** La bodega siempre hace lo mismo. La primera vez que un CEDIS lee un bulto, queda "Llegó". Si lo lee otra vez, 10 minutos después o más, queda "Salió". El tiempo está en `ESPERA_SALIDA`, en `nucleo.js`.

**Histórico.** Nada se borra. Cada madrugada las guías cerradas hace más de 45 días pasan a la pestaña "Histórico", y el Tracking las sigue encontrando. Las fotos quedan en Drive.

Mientras `API_URL` esté vacío en `config.js` todo corre en **modo prueba**, solo en el navegador de cada persona.

## Activarla

**1. Base compartida**
1. Crea un Google Sheet llamado "RUTA", con una cuenta que controle Mercadeo. Quien puede editar esa hoja puede cambiarlo todo: no la compartas.
2. Extensiones > Apps Script. Borra lo que haya y pega `apps-script/Code.gs`.
3. Elige la función `configurar`, pulsa Ejecutar y acepta los permisos. Tu correo queda como administrador.
4. Implementar > Nueva implementación > Aplicación web. Ejecutar como: **Yo**. Acceso: **Cualquier persona**. Copia el link que termina en `/exec`.

**2. Página**
1. Pega ese link en `API_URL`, dentro de `config.js`.
2. Sube la carpeta a un repositorio `ruta` y activa GitHub Pages.
3. Si la dirección no es `https://cdizquierdoc-hub.github.io/ruta/`, corrígela en `URL_PUBLICA` antes de imprimir: va dentro del QR.

**3. Accesos**
1. Entra a `admin.html` > Agencias > Subir lista, y elige `directorio-agencias-RUTA.csv`. Tiene celulares y correos: no lo subas al repositorio.
2. Ahí mismo, pon tu nombre en lugar de "Administrador" y agrega a quienes crean guías.
3. Con el equipo de cada bodega, escanea el QR de su CEDIS que sale en `admin.html`.

## Límite de correos
Google permite un número de correos al día (unos 100 en una cuenta Gmail gratuita, más en una de empresa). Cada jefe pide código una vez cada 90 días; conviene arrancar por zonas.

## Si cambias las reglas
`nucleo.js` está copiado dentro de `Code.gs`. Copia el cambio al otro y publica una versión nueva en Apps Script.

Librerías: jsPDF (MIT), zxing-wasm (MIT), qrcode-generator (MIT), SheetJS (Apache 2.0), Lucide (ISC), tipografía REM (OFL).

## Transporte
- `transporte.html`: pantalla del supervisor (solo mira). Entra con su correo si está marcado como **Supervisor** en Administración > Equipo de transporte.
- Al crear guías se elige **Recoger en JTM** o **Lo lleva el proveedor**. El correo se abre ya escrito en el Outlook de quien hace la guía.
- RUTA avisa al supervisor cada 15 minutos si hay envíos nuevos, y de lunes a viernes a las 7 con todo lo pendiente.
- Las cédulas del permiso solo las ven quien hizo la guía y el supervisor, y se borran de la guía cuando el bulto llega a bodega.

## Actualizar Google (Apps Script)
Pegar `apps-script/Code.gs`, guardar, ejecutar `configurar` y luego Implementar > Gestionar implementaciones > Editar > Nueva versión. El link no cambia.
