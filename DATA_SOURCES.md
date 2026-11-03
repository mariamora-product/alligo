# Datos de demo y almacenamiento

## Datos de demostración

Todo es ficticio. La interfaz no lo anuncia con etiquetas («demo», «simulado»): se presenta como un
producto real, y estas fuentes están documentadas aquí.

| Dato | Origen | Dónde |
|---|---|---|
| Mutua | «Mutua Solana», única aseguradora; teléfono 900 000 000 | `src/domain/seed.ts`, `providers.ts` |
| Conductora | María Martín, póliza MS-2024-4821 (vigente hasta el 31/03/2027, cobertura estándar), SEAT León gris 4821 LKM (foto en `public/vehicles/`, con la matrícula en blanco) | `DEMO_DRIVER` |
| Coberturas | Estándar (grúa 150 km, taxi, coche de sustitución 3 días, desde el km 0) y básica (50 km, sin taxi ni coche, desde 25 km) | `STANDARD_COVERAGE`, `BASIC_COVERAGE` |
| Expedientes de fondo | 10 casos (AG-0131 … AG-0140) en estados variados, con fechas relativas al momento de cargar | `generateSeed()` |
| Proveedores y tripulaciones | Grúas Norte Madrid, Asistencia Centro 24 h, Remolques del Sur, con conductores y matrículas de grúa inventados; estimación de llegada estable por caso | `providers.ts` |
| Fotos de los casos | Fotografías generadas con IA (sin matrículas legibles ni personas) | `public/demo-photos/` |
| Caso de los escenarios | A-45, km 147, sentido Málaga (Antequera), tres personas y un niño | `EXAMPLE_DRAFT` |

Los expedientes de fondo se construyen **aplicando acciones a través de la máquina de estados real**, así
que sus cronologías cumplen las mismas reglas que un caso nuevo.

**Ubicación.** «Usar mi ubicación» usa el GPS real del navegador (con permiso) y el geocodificador inverso
público de OpenStreetMap (Nominatim, © colaboradores de OpenStreetMap). Los mapas usan teselas de
OpenStreetMap con Leaflet. La posición de la grúa se interpola entre su salida y la hora estimada de llegada.

## Expedientes: localStorage

- Clave `alligo-cases`: lista de expedientes enviados y el siguiente número.
- Clave `alligo-driver`: el borrador del conductor (solo en su dispositivo) y los expedientes enviados desde él.
- Clave `alligo-demo`: interruptores de «Escenarios» (fallos preparados, sin cobertura).
- Clave `alligo-session`: sesión simulada del gestor.

Cada clave lleva versión; si cambia el formato, se vuelve a los datos iniciales en lugar de fallar.

**Sincronización entre pestañas.** Cuando una pestaña escribe, el navegador avisa a las demás (evento
`storage`) y estas recargan el estado. Así la vista dividida (dos iframes) y dos pestañas del mismo
navegador ven los cambios al momento. **Límite:** no hay servidor. Otro navegador, otro dispositivo o una
ventana privada no comparten datos.

El borrador nunca se escribe en `alligo-cases`: la consola no puede verlo hasta que se envía.

## Fotos: IndexedDB

- Antes de guardar, cada foto se reduce a un JPEG de 1280 px como máximo (unos 100–250 KB).
- Los bytes se guardan en la base IndexedDB `alligo-photos`, con el identificador de la foto como clave.
- El expediente solo guarda **referencias** (`PhotoRef`: id, vista, fecha, rol). Las fotos de ejemplo usan
  una URL estática en vez de IndexedDB.
- IndexedDB se comparte entre pestañas del mismo origen, así que el gestor ve las fotos que añade el conductor.

**Al recargar:** expedientes, borrador y fotos siguen ahí. Si alguien borra los datos del sitio, o abre la
consola en otro navegador, la referencia existe pero la imagen no. La interfaz lo indica («Imagen no
disponible en este navegador») en lugar de mostrar una imagen rota.

**Fallos de subida:** si una foto no se guarda (se puede provocar desde «Escenarios»), la
solicitud no cambia de estado y se ofrece reintentar. Las fotos no se exigen en ningún momento.

**Reiniciar datos:** vuelve a generar los expedientes de fondo, vacía el borrador, borra las fotos de
IndexedDB y desactiva los fallos preparados.

## Sustituir el almacenamiento por una API

La interfaz solo depende de `CaseRepository` (`src/state/repository.ts`): `list`, `get`, `subscribe`,
`submit` (idempotente por `idempotencyKey`), `apply`, `addPhoto`, `removePhoto` y `reset`. Los métodos ya
son asíncronos y pueden fallar, como lo haría una API. Para conectar un backend basta con implementar un
`ApiCaseRepository` y cambiar una línea en `src/state/cases.ts`. Las fotos pasarían a subirse a un
almacenamiento de objetos y `PhotoRef.src` apuntaría a su URL.
