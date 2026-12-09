# allígo: documento de traspaso

Para la IA que continúa el trabajo. Léelo entero antes de tocar nada. Después, `DESIGN_DECISIONS.md` es la fuente de cada decisión (por número de sección). Cuando este documento y ese registro no coinciden, manda este: abajo está la lista de párrafos del registro que se han quedado viejos.

Estado al escribir esto (9 de diciembre de 2026): rama `design-system-and-driver-flow`, lista para publicarse en `main` con un pull request, en el repo `mariamora-product/alligo` (el remoto local puede seguir llamándose `nimijita90/alligo`: GitHub redirige).

---

## 1. Qué es y para quién

- **Qué:** un prototipo funcional de asistencia en carretera B2B2C. Una aseguradora ficticia, **Solana Mutual**, se lo ofrece a sus asegurados. Son dos productos que comparten **un único caso**:
  - **App de la conductora** (móvil, `driver.html`). Pide ayuda y sigue la grúa. Persona: María Martín.
  - **Consola del agente** (escritorio, `#/console`). Revisa, pregunta, asigna grúa y taxi, y sigue el caso. Persona: Javier Navarro.
- **Para quién:** es un proyecto de portfolio de **María Mora, Lead Product Designer**. Lo verán recruiters y hiring managers. Cada decisión de diseño tiene que poder defenderse en un case study, y por eso existe `DESIGN_DECISIONS.md`.
- **Qué no es:** no se envían peticiones reales, no hay backend y los datos son inventados (`DATA_SOURCES.md`).
- **Idiomas:** la interfaz y la documentación del repo están **en inglés**. Con María se habla **en español**.

## 2. Qué está construido y cómo está organizado

**Stack:** Vite 6, React 19, TypeScript estricto y Tailwind v4 con tokens en `@theme`. Iconos de Lucide a través de `src/ui/icons.tsx`. Leaflet para el mapa. No hay librería de componentes (ver el apartado de Radix en 3). Hay un store propio sobre `useSyncExternalStore`, con `localStorage` y sincronización entre pestañas, y un router por hash. Se despliega en Netlify **desde `main`**.

```
npm run dev | npm test (Vitest) | npm run test:e2e (Playwright + axe) | npm run build
```

| Carpeta | Contenido |
|---|---|
| `src/domain/` | Reglas puras. `machine.ts` es la máquina de estados con guardas: draft → submitted → reviewing ⇄ needs_information → assigned → en_route → on_scene → completed, y cancelled. También: `sla.ts` (objetivos de 5, 15 y 10 min, que son supuestos), `queues.ts` (alertas y `topAlert`), `inboxFilter.ts` (búsqueda y filtro, puro), `labels.ts` (todos los textos de estado; uno solo para las dos apps), `tow.ts` (ruta y posición simuladas de la grúa), `providers.ts` (grúas, taxis y teléfonos de relay), `seed.ts` (casos AG-0134 a AG-0141). |
| `src/state/` | `repository.ts` (adaptador `CaseRepository`, preparado para cambiarse por una API; versión de store 10), `scenarios.ts` (escenarios de demo), `reset.ts`. |
| `src/features/driver/` | `SafetyCheck` (la pregunta del 112) → `RequestSteps` / `PhotosStep` / `ReviewStep` → `CaseTracking` (seguimiento, `TowMap`, `DriverUpdates` «Add or correct something», `Withdraw`) · `DriverHome` · `DriverAccount` (historial detrás del avatar) · `RateService`. |
| `src/features/manager/` | `Inbox.tsx` (tabla, tarjetas en móvil, panel de cola; `useInboxFilters` y `useInboxRows`, que también usan los atajos J/K) · `filterStore.ts` (filtro en la URL) · `CaseDetail.tsx` (tres columnas: cola, caso y la columna de la derecha con quién es quién) · `CaseOps.tsx` (cancelar, cambiar la hora de llegada, sin proveedor). |
| `src/ui/` | `primitives.tsx` (Button, TextAction, Notice, Sheet/Dialog, StatusBadge, AttentionIndicator, Tooltip, Counter, campos), `MessageThread.tsx`, `icons.tsx`. |
| `src/app/` | `ConsoleShell`, `DemoControls` (el botón «Scenarios»). |
| `src/styles/index.css` | Todos los tokens de color y los estados de interacción. |
| `e2e/acceptance.spec.ts` | 24 pruebas: el recorrido completo con dos pestañas sincronizadas y axe. Vitest tiene 55. |

**Recorrido que funciona de principio a fin:** la conductora pide ayuda → el agente revisa → pregunta un detalle → ella responde → el agente asigna grúa (y taxi si hace falta) → la grúa va en camino, con mapa y hora de llegada → llega → avisos y correcciones → completado → valoración por email.

## 3. Decisiones (y descartes)

### Producto
- **Seguridad antes que el formulario** (§3, §3b). La primera pregunta es «Is anyone hurt or in immediate danger?». El «Yes, call 112» es la llamada directamente, sin pantalla intermedia. Fue idea de María: en pleno susto la gente no recuerda a quién llamar.
- **Dos productos y ninguno sabe del otro** (§1b). No hay selector de rol. La conductora no inicia sesión: la identifica el enlace de su aseguradora. La consola se abre ya con la sesión iniciada. La interfaz nunca dice «demo»; lo de la demo va detrás de «Scenarios».
- **Una solicitud abierta a la vez.** El historial va detrás del avatar, no en la home: nadie tiene varias averías al día (§12w).
- **«What do you think it needs?»** (A tow / A fix here / I'm not sure) en lugar de «¿Se puede conducir?»: si se pudiera conducir, no estaría pidiendo ayuda (§12z).
- **Fotos:** una sola y opcional, con «Add more» hasta 5. Nunca bloquean la ayuda. Después de enviarlas no se pueden borrar, y ya no existe el aviso «A photo was sent by mistake»: si pasa, usa «Something else» (§4, §16f).
- **Después de enviar no se edita: se avisa** (§12l). Lo que se puede añadir o corregir: ubicación, teléfono, «otra cosa» y fotos. Las personas y el problema no cambian.
- **Los estados son idénticos** en la app y en la consola (§12u).
- **Esperar con seguridad, según la DGT** (§3c): aviso «While you wait» hasta que llega la ayuda (encender la V-16 desde dentro; salir solo si hay un sitio seguro fuera de la calzada, por el lado contrario al tráfico; si no, dentro con el cinturón). Bajo la matrícula de la grúa: comprobarla antes de entregar el coche y no pagar ni firmar nada (RACE, grúas pirata). Es la decisión que salió de investigar, con fuentes.
- **Vehículos cuadrados, la conductora redonda** (§12c-2): grúa y taxi van en cuadrados con esquinas redondeadas en tarjeta, mapa y leyenda. El coche se dibuja de frente (`car-front`, §12c-3).
- **La grúa y el taxi la llaman a ella**, no al revés. No hay botones de llamar en la app; el agente tiene los teléfonos (relay 900 000 111 y 900 000 222) (§17i-c0).
- **El destino del coche se acuerda con el gruista** al llegar, no en el formulario (§12x).
- **Taxi solo si hace falta.** Si son dos, caben en la grúa (§12d).
- **La valoración llega por email**, con dos preguntas. Se puede responder en la app como alternativa (§12p).
- **El agente puede cancelar «a petición de María»**, porque le llaman por teléfono (§12s).
- **Sin «Undo»** en las acciones del agente (§12y).

### Consola
- **Tres desplegables desde 1024 px, sin colas** (§16c, §16h, §16o). Status, Attention y orden, uno junto a otro, cada uno con ancho fijo (lo elegido largo se corta con «…»). Cada botón dice lo elegido («Status: Assigned»), así que no hay chips debajo. Por debajo de 1024 px y en la cola junto a un caso hay un único «Filter» al lado de la búsqueda, con una etiqueta por valor aplicado («Received», «Overdue»; un grupo entero es una sola etiqueta): la regla es el ancho, no el dispositivo. La tabla también empieza en 1024 px; por debajo, tarjetas. Por defecto no hay nada marcado, lo que equivale a todos los casos abiertos. La búsqueda es amplia: nombre, teléfono, dirección, grúa, póliza… Los contadores son facetados. El filtro se guarda en la URL.
- **Orden «Most urgent first» por gravedad** (§15e): primero heridos o peligro (pulsó 112 antes de pedir ayuda), luego accidente, niños o moto, luego el resto; dentro, primero lo rojo (afectado ahora) y luego el retraso. Todas las alertas del caso van en la columna Attention, una por línea (`alertsOf`); si hay dos, son dos. Nada de flechas en las cabeceras: el orden también lo usan el panel, el móvil y J/K.
- **La clave del caso es la primera columna**, la fila entera abre el caso y no hay botón por fila, como en Jira. J/K pasan al caso siguiente o al anterior.
- **Tooltips en los estados** de la tabla, con una línea que explica cada uno (también con teclado).
- **Vocabulario de la consola** (§16i): «Cases», nunca «Requests»; «provider» es la empresa y «tow» lo que va; nunca «help». El paso vencido lleva nombre: «Set-off 43 min overdue».
- **«Next step» va antes que la información**, con un único botón principal por tarjeta.

### Descartado (no lo propongas otra vez sin un motivo nuevo)
| Descartado | Por qué |
|---|---|
| Colas o vistas rápidas («Needs attention», «Not reviewed», «Míos»…) | Con un solo tipo de agente y pocas decenas de casos, eran el filtro con otro nombre. |
| «Needs attention» como atajo, como grupo o con contador rojo | Mezcla una grúa que llega tarde con un formulario que vence en un minuto. El contador rojo parece de notificaciones. |
| Vistas Board y Map | No se arrastran tarjetas y nadie decide nada por proximidad (§16d). |
| Radix Themes | Necesitaba demasiados overrides y el resultado era más genérico (§17k). |
| Botones de acción en cada fila («Mark on the way»…) | Solo abrían el caso y prometían acciones que no hacían. |
| Botones para llamar a la grúa o al taxi desde la app | El gruista va conduciendo y quien coordina es la aseguradora. |
| Pregunta de destino o taller en el formulario | Se habla con el gruista. |
| Tres huecos para fotos | Parecen tres tareas obligatorias para alguien que está en el arcén. |
| Historial de solicitudes en la home | Casi siempre estaría vacío. |
| Valoración dentro de la app como opción principal | Nadie vuelve a abrir la app para eso. |
| Editar personas o problema después de enviar | No cambian. |
| Pantalla de inicio de sesión del agente | Añadía un clic y no enseñaba nada. Ahora «Sign out» está desactivado y pone «Not available in the demo». |

## 4. Reglas de diseño

### Color (todo sale de los tokens de `index.css`; no inventes colores)
- **Navy `#222749`:** texto, superficies oscuras y **el botón principal de las dos apps**.
- **Coral `#FF4848`:** solo acento de marca (logo, chincheta del mapa, «New»). **Nunca texto ni botón.**
- **Peligro `#B42318`**, con fondo `#FFE5E5`. **Ocre `#725500`** para los avisos ámbar: María ha decidido mantenerlo.
- **Gris neutro `#F0F1F6`** para un bloque «que hay que hacer». No hay tintes celestes ni azules de selección para resaltar.
- **Verde de éxito `#2d7b69`** (teal, lo eligió María): pasos completados del seguimiento, iconos de éxito, checks de cobertura. Solo gráficos; el texto sobre relleno verde va en `#204e47`.
- **Escenario `#1b1f3b`** (el navy un poco más oscuro) detrás de los productos en la portada y el móvil; etiquetas de dispositivo en `#dfe1f1`.
- **Estados de interacción:** hover `#E8EAF1`, pulsado `#DDE0EA`, seleccionado `#E9ECF8` con una barra navy de 3 px (hover sobre seleccionado `#D9DEF3`).
- **Retrasos:** exactos hasta 2 h; después «over 2 h». La demo se reinicia sola si tiene más de 3 h (§16p).
- **Contraste AA comprobado.** Cada token lleva su ratio en un comentario.

### Componentes
- **Botones:** uno principal por tarjeta y por pantalla.
  - Secundario: con contorno, y en hover un relleno gris claro, nunca navy.
  - `ghost-danger` para «Cancel the service»: palabras rojas y relleno rojo suave en hover, **sin subrayado**.
  - `danger-soft` para «I no longer need help».
- **Etiquetas:** **solo los estados son lozenges con relleno** (12 px, negrita, mayúsculas, radio de 3 px).
  - Las alertas son icono y texto, sin fondo: rojo si afecta ahora a alguien en la carretera, ocre para nuestros plazos.
- **Avisos:** cuatro tonos (neutral, success, warning, error), cada uno con su relleno y su icono de Lucide. **Nunca con borde.**
- **Sin outlines para resaltar tarjetas.** Se resaltan con relleno: gris para algo que hacer, navy para la solicitud en curso.
- **Sin líneas discontinuas.** Las de separación, las mínimas: en las filas de «What you sent» solo hay borde en la cabecera.
- **En móvil, los diálogos son bottom sheets**; a partir de 640 px, diálogo centrado. Es el mismo componente (§17i-0).
- **Iconos:** solo Lucide, del mismo grosor, sin SVG hechos a mano.
- **Tipografía:** Inter para el texto, DM Sans para los titulares.
- **Táctil:** 44 px como mínimo y 52 px para la acción principal. Una sola columna a partir de 360 px.

### Tono
- Sin celebraciones ni «Great!». Cada mensaje dice qué ha pasado y qué viene después (§13).
- Calma ante los retrasos: «This is taking longer than usual».
- Palabras sencillas: «Needs a taxi», «1 child», no abreviaturas.
- La interfaz nunca dice «demo», salvo la nota de «Sign out».

## 5. Qué falta y siguiente paso

1. **Publicar con pull requests, no con push a `main`.** María quiere las insignias de GitHub (Pull Shark, YOLO, Pair Extraordinaire), así que todo llega a `main` por pull request que ella abre y fusiona desde su cuenta. Cada commit lleva la línea `Co-authored-by: María Mora <design@mariamoragarcia.com>` (ella diseña y decide). La web pública es https://alligo.netlify.app (proyecto «alligo» en Netlify, desde `main`). Los dos primeros pull requests se fusionaron el 9 de diciembre de 2026.
2. **Pendiente abierto (§17h).** «Overdue» mide nuestro retraso frente a objetivos supuestos, no lo que la conductora lleva esperando de verdad. El texto podría ser más honesto.
3. **Decisiones abiertas, no bloquean:** navegación caso anterior / siguiente en la consola (propuesta: un «siguiente» que sigue la lista del agente, con flechas y «3 of 7»); jerarquía de botones del aviso («Edit details» principal, «Call María» secundario, «Nothing to change» como acción de texto); el mensaje de María en la tabla (cita de dos líneas como máximo).
4. **Mejoras a futuro:** una app o un enlace para el operario de la grúa (hoy la empresa llama al agente).

## 6. Lo que harías mal si lo adivinaras

**Del proceso**
- **No abras pull requests, no hagas merge a `main` ni publiques nada sin preguntar.** Commit y push a la rama de trabajo, sí.
- **Puede haber otra conversación** trabajando en la misma rama: haz `git fetch` antes de empezar y antes de cada push.
- **Comprueba cada cambio visual antes de enseñarlo:** compila, pasa las pruebas, haz una captura y mírala.
- **Sitio de demo:** Netlify despliega `main`. Si María dice que «en la web no está», mira si el último pull request está fusionado.
- **Datos viejos:** los datos de demo se generan en relación con el momento de la carga y se quedan en `localStorage`; a las 3 h la demo empieza de cero sola (§16p), y Scenarios → Reset lo hace al momento. Si cambias la forma de los datos, sube la versión del store en `repository.ts`.

**Herramientas**
- Para las capturas hay que reiniciar `vite preview` (puerto 4173) antes de cada script. El nombre del asset siempre se lee con `ls dist/assets`; no lo adivines.
- En el visor de artifacts de claude.ai no cargan los tiles del mapa (CSP). Por eso existe el fondo dibujado `map-drawn`; no lo quites.
- Playwright no hace clic en un botón con `aria-disabled` si no se fuerza (`{ force: true }`).

**De criterio**
- **Buenas prácticas genéricas aplicadas sin contexto.** Es justo lo que María ha ido corrigiendo, en todos los casos de la tabla de descartes.
- **Pregúntate antes de añadir algo:** ¿quién lo usa, en qué situación (en el arcén y con estrés, o el agente al teléfono) y con qué frecuencia?
- **Lo que María rechaza siempre:**
  - outlines y bordes para resaltar;
  - líneas discontinuas;
  - dos botones principales en una tarjeta;
  - etiquetas con relleno para algo que no es un estado;
  - contadores rojos fuera de las notificaciones;
  - subrayado en hover junto a botones;
  - hover navy en botones secundarios;
  - tintes celestes;
  - iconos incoherentes;
  - redundancias, es decir, la misma información en dos sitios.
- **Cada columna dice una sola cosa.** Nunca metas una alerta o un estado en otra columna (Problem, People…): las alertas van en Attention, el estado en Status.
- **No traduzcas la interfaz al español** y no cambies el ocre.
- **Cuando María pregunte «¿tú qué piensas?», da una recomendación clara con su motivo** y, si es visual, una captura con dos o tres opciones. Después aplica lo que elija. Anota cada decisión en `DESIGN_DECISIONS.md`, con el porqué y lo que se probó antes, porque va al case study.

**Registro al día.** Los párrafos viejos de `DESIGN_DECISIONS.md` se corrigieron el 9 de diciembre. Si encuentras otro, corrígelo allí y no lo anotes aquí.
