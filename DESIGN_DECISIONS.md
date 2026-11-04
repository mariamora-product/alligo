# Decisiones de diseño

Registro de decisiones de producto, UX e ingeniería de **allígo**, un MVP de portfolio. Cada entrada sigue el
formato contexto → decisión → por qué → coste. Las decisiones de producto son **hipótesis de diseño**: no
salen de una investigación con usuarios ni están validadas.

---

## Producto y alcance

### 1. Dos roles, un expediente
**Contexto.** El briefing fija la experiencia del conductor y propone una consola mínima para el gestor.
**Decisión.** Ambos roles leen y escriben el **mismo** objeto `Case`. No hay copias ni mensajes entre
vistas: lo que cambia el gestor es, literalmente, lo que lee el conductor.
**Por qué.** Es la forma más simple de que el estado sea coherente y de que la cronología sea única.
**Coste.** Si el expediente creciera (siniestros, peritación), habría que separar vistas por rol.

### 1b. Dos productos y una puerta de entrada
**Contexto.** La primera versión era una sola app con selector de rol y una portada que explicaba la demo:
parecía una presentación, no un producto.
**Decisión.**
- La app de la conductora (`conductor.html`) y la consola de la mutua (`#/gestor`) son productos separados.
  Ninguno sabe que existe el otro, salvo por el expediente compartido.
- La conductora no inicia sesión: la identifica el enlace de su mutua y una contraseña sería una barrera en una urgencia.
- Al abrir el enlace sin nada en curso, la app arranca en la primera pregunta («momento cero»).
- El gestor entra con su cuenta de trabajo (pantalla de inicio de sesión simulada, con los datos ya rellenados).
- La pantalla inicial del proyecto solo pregunta «¿Qué quieres ver?»: conductora o gestor, y un enlace para
  verlas a la vez. Es la puerta del portfolio, no parte de ninguna de las dos apps.
- La interfaz no dice «demo» ni «simulado»: eso se explica en este documento y en el README, como en SRC.
**Coste.** El briefing pedía un selector de rol visible e identificar la app como demostración. Se cubre con la
pantalla inicial, el botón «Escenarios» y la documentación, a cambio de que la interfaz se lea como un producto real.

### 2. Alcance deliberado
Solo se construye el recorrido completo: pedir ayuda → revisar → aclarar → asignar → en camino → completar.
Lo que queda fuera (multiaseguradora, facturación, siniestros, peritación, chat, analítica) se documenta en
la página «Alcance y limitaciones» y aquí, **sin pantallas vacías** que aparenten amplitud.

### 3. La seguridad va antes que el formulario
**Decisión.** Antes de pedir datos, una sola pregunta: «¿Hay alguien herido o en peligro inmediato?». La
respuesta «Sí» **es** la llamada: «Sí · Llamar al 112», un enlace `tel:` que el móvil pide confirmar. Un toque,
sin leer otra pantalla en el momento de máxima tensión. No hay llamadas automáticas ni instrucciones médicas.
Al volver a la app se muestra la pantalla de emergencia, desde la que se puede pedir la grúa cuando estén a salvo.
**Por qué.** En una emergencia, el producto no debe competir con los servicios de emergencia.
**Coste.** Un paso más para la mayoría, que no está en una emergencia. Lo mantenemos corto y con dos botones grandes.
La pantalla dice expresamente que la pregunta no es un diagnóstico ni una garantía de seguridad.

### 4. Las fotos nunca bloquean la ayuda
- Todas las vistas sugeridas son opcionales. Si no hay fotos, el botón principal es «Añadir más tarde».
- Se pueden añadir fotos después de enviar, desde el seguimiento.
- El gestor puede asignar asistencia sin fotos, y la interfaz se lo recuerda.
- Un fallo al subir una foto no cambia el estado del expediente.
- El texto avisa de no acercarse al tráfico para hacer fotos.
- No hay IA que diagnostique daños, calcule costes ni decida la cobertura.

### 5. Datos de demostración identificados
Una única «Mutua Solana» con póliza y vehículo precargados, etiquetados «Demo». La cobertura **no** se
comprueba, y la interfaz lo dice. Proveedores y horas llevan la etiqueta «Simulado».

---

## Modelo de estados

### 6. Una máquina de estados con guardas en el dominio
**Decisión.** `src/domain/machine.ts` define, en una única tabla, cada transición, el rol que puede hacerla y
lo que necesita. La interfaz pregunta `availableActions()` para decidir qué mostrar. Todo cambio pasa por
`applyAction()`, que lo rechaza si no es válido.

| Estado | Texto para el conductor | Lo provoca |
|---|---|---|
| draft | Solicitud sin enviar | — |
| submitted | Solicitud recibida | Conductor envía |
| reviewing | Estamos revisando tu solicitud | Gestor inicia revisión / conductor responde |
| needs_information | Necesitamos un dato más | Gestor pide aclaración |
| assigned | Asistencia asignada | Gestor asigna proveedor |
| en_route | Asistencia en camino | Gestor confirma salida |
| completed | Atención completada | Gestor completa (con confirmación) |

**Reglas que se cumplen y están testeadas:**
- No se puede completar un borrador ni saltarse estados.
- El borrador no existe para la consola: vive solo en el dispositivo del conductor.
- Un expediente se asigna una sola vez. Un doble clic o dos pestañas a la vez no generan dos proveedores.
- Cada acción la hace el rol que le corresponde.
- Las fotos no cambian el estado.
- Cada evento de la cronología guarda el rol y la hora.

**Por qué.** Una sola fuente de verdad. Si un botón apareciera por error, el dominio seguiría rechazando el cambio.

### 7. Validación contra el estado más reciente
El repositorio vuelve a leer el expediente **después** de la latencia simulada y valida contra ese estado,
no contra el que vio el botón. Así se resuelven las carreras entre pestañas: si dos gestores asignan a la
vez, el segundo recibe «Este expediente ya tiene un proveedor asignado».

### 8. Envío idempotente
**Contexto.** Tras un fallo de red, el conductor reintenta, y puede pulsar dos veces.
**Decisión.**
- El borrador nace con una `idempotencyKey`, y el repositorio devuelve el expediente existente si esa clave ya se envió.
- El botón queda bloqueado solo mientras hay una petición en curso.
- El error dice «No se ha enviado. Tus datos siguen guardados.» junto al botón «Reintentar el envío».

**Por qué.** Reintentar debe ser seguro. Duplicar una petición de grúa tiene un coste real.

---

## UX del conductor

### 9. Una mano y atención limitada
- Una sola columna, a partir de 360 px.
- La acción principal queda fija abajo, al alcance del pulgar.
- Zonas táctiles de al menos 44 × 44 px (52 px en la acción principal).
- Cuatro pasos con indicador «Paso 2 de 4».
- Pocos campos: ubicación, tipo, si puede circular, descripción corta y teléfono precargado.
- No hay cuestionario de seguros.

### 10. Ubicación: GPS real y siempre editable
«Usar mi ubicación» pide permiso al navegador, toma la posición del GPS y la convierte en una dirección legible
con el geocodificador inverso de OpenStreetMap (Nominatim). La conductora puede corregirla o escribirla a mano:
la dirección escrita basta para pedir ayuda. Si niega el permiso, se le explica cómo activarlo y se sigue a mano.
Si falla la búsqueda de la dirección, se guardan las coordenadas y se pide una referencia. El gestor ve de dónde
salió la dirección (escrita o GPS del móvil) y las coordenadas.
**Límite:** el visor de artefactos de claude.ai no permite pedir el GPS; allí solo funciona la dirección escrita.
En producción, el geocodificador debería ser un servicio contratado: Nominatim público tiene límites de uso.

### 11. Nada se pierde
El borrador se guarda en cada cambio. Retroceder, cambiar de rol o recargar conserva lo escrito. La
pantalla de inicio ofrece «Continuar mi solicitud».

### 12. El seguimiento no exige mantener nada abierto
El seguimiento lee el expediente compartido. Se actualiza solo y anuncia los cambios por `aria-live`, y
funciona al volver a abrirlo desde el inicio. «Asistencia asignada» solo aparece cuando el gestor asigna.
Sin estimación de llegada se muestra «Pendiente de confirmar».

### 12b. Tiempos en cada paso
**Contexto.** Tras una avería, la pregunta que más pesa es «¿cuánto va a tardar?».
**Decisión.**
- Cada paso pendiente del seguimiento dice el plazo habitual («Normalmente en menos de 5 min»).
- El siguiente paso da una hora concreta («antes de las 18:52»). Si se pasa, lo reconoce con calma: «Está
  tardando más de lo habitual. Tu solicitud sigue en curso».
- El gestor ve el mismo plazo en el detalle («Asignar antes de las 19:09») y «Fuera de plazo» en la bandeja.
- Los objetivos (5, 15 y 10 min) están en `src/domain/sla.ts`. **Son supuestos de diseño**, no datos medidos:
  deben venir de los niveles de servicio reales de la mutua.

### 12c. Dónde está la grúa y cuánto le queda
Con la grúa en camino, la conductora ve una cuenta atrás («Llega en 12 min»), la hora y la distancia, y un mapa
con su posición y la de la grúa (OpenStreetMap con Leaflet). **Límite:** no hay conexión con los proveedores,
así que la posición de la grúa se calcula: sale de una base a unos kilómetros cuando el gestor marca «en
camino» y avanza en línea recta hasta llegar a la hora estimada (`src/domain/tow.ts`). Una integración real
sustituiría ese cálculo por el GPS del proveedor. Sin coordenadas de la conductora (dirección escrita a mano),
se muestran la cuenta atrás y la hora, sin mapa.

### 12d. Personas en el coche y taxi
La solicitud pregunta cuántas personas viajan (con un selector de − y +, sin teclear) y, si hay más de una,
si viajan niños. Si hay niños, o más personas de las que caben en la cabina de la grúa (2), la consola
sugiere enviar también un taxi y explica por qué. El gestor decide, y la conductora ve que va un taxi.
La capacidad de la cabina es un supuesto a validar con los proveedores (`src/domain/occupants.ts`).

### 12e. Quién viene: conductor, grúa y matrícula
Como en las apps de transporte, al asignar se muestra el conductor («Sergio M.»), el tipo de grúa y su
matrícula, con un botón «Llamar». Las llamadas pasan por la línea de la mutua (número enmascarado), así que
nunca se expone el teléfono del conductor. Los equipos de cada proveedor son ficticios (`src/domain/providers.ts`).

### 12f. Sin cobertura en carretera
Si el móvil no tiene datos, una barra lo dice («Sin conexión. Guardamos lo que hagas…») y «Enviar» deja la
solicitud guardada en el móvil: se envía sola en cuanto vuelve la señal, sin duplicarse (misma clave de
idempotencia), y mientras tanto ofrece el teléfono de la mutua. Se puede mostrar con «Escenarios → Sin cobertura».

### 12g. Avisos de novedades
Cuando el gestor cambia el expediente, la conductora recibe un aviso en la app («Tu grúa está en camino…») y,
si lo ha permitido, una notificación del sistema cuando la app está en segundo plano. **Límite:** sin servidor no
hay notificaciones push con la app cerrada; en producción se enviarían por push. Los avisos se muestran de uno en
uno: en el móvil, varios apilados tapan la pantalla.

### 12h. Detalles de app real
- Textos de privacidad cortos donde se piden datos sensibles (ubicación y fotos) y páginas de Privacidad y
  Condiciones del servicio, con contenido ilustrativo.
- «Llamar a Mutua Solana» en el seguimiento: en una urgencia mucha gente prefiere hablar con alguien.
  El número (900 000 000) es ficticio.
- Instalable en el móvil: manifiesto, icono con el símbolo «ll», color de la barra y márgenes para la zona
  segura del iPhone.
- La consola muestra la ubicación en un mapa, con la grúa cuando está en camino.

### 13. Tono sin celebraciones
Tras un accidente no hay confeti ni «¡Genial!». Los mensajes dicen qué ha pasado y qué viene después
(«Un gestor de Mutua Solana va a revisarla. No hace falta que mantengas esta pantalla abierta.»).

---

## UX del gestor

### 14. La bandeja sirve para elegir el siguiente caso
- Muestra identificador, antigüedad, vehículo, tipo y estado.
- Por defecto: abiertas, las más antiguas primero.
- Busca por expediente o matrícula, con o sin espacios ni guiones.
- Las nuevas solicitudes se anuncian sin recargar.
- No hay gráficos, KPIs, ingresos ni rankings inventados. Solo se cuenta cuántas están sin revisar.

### 15. «Siguiente paso» antes que la información
**Decisión.**
- El detalle empieza con un bloque que solo contiene las acciones válidas en ese estado.
- Cada acción explica qué verá la persona asegurada.
- Completar pide confirmación.
- Las preguntas de aclaración ofrecen ejemplos concretos para no reescribir siempre lo mismo.

**Por qué.** Reduce la carga de decidir qué se puede hacer. La información del caso sigue debajo y la cronología a la derecha.

### 15b. Lo que hace la conductora se nota en la consola
Con la consola abierta, una solicitud nueva entra en la bandeja sin recargar, marcada «Nueva» (hasta que el
gestor la abre) y con un aviso. También avisa cuando la conductora responde a una aclaración o añade una foto.
Al cargar la consola no se anuncia nada: solo los cambios en tiempo real.

### 16. Pantalla ancha y pantalla estrecha
En pantallas muy anchas, la bandeja se queda como lista compacta junto al detalle (elegir → actuar → elegir).
En las más estrechas, se muestra una vista cada vez con «← Solicitudes». La tabla puede desplazarse en
horizontal, así que no se corta información esencial.

---

## Identidad y accesibilidad

### 17. Marca aplicada como sistema, sin paleta de estados
- Índigo `#22294F`: base, texto y superficies oscuras.
- Coral `#FF4E45`: solo la acción principal de cada pantalla y acentos. Texto sobre coral en `#14182F`.
- Neutros de la guía para todo lo demás.
- Los estados se expresan con **icono propio + texto** y un color suave por **significado para el gestor**:
  ámbar = recibida, nadie la ha mirado; violeta = esperando a la conductora; azul = en curso; verde = completada.
  El briefing retiraba la paleta de estados anterior por su aspecto; esta se ha rehecho para convivir con el
  índigo y el coral, con texto oscuro sobre fondos suaves (contraste ≥ 7:1). El coral sigue reservado a la
  acción principal.
- Los errores llevan icono, texto y un borde: el coral nunca es la única señal.
- Titulares en **DM Sans** 700 (ver 17b), interfaz en Inter 400/500/600.
- Radio de 8 px y espaciado 4/8/12/16/24/32.
- El claim «Right there with you.» solo aparece en momentos de marca: inicio de la demo e inicio del conductor.

### 17b. Titulares en DM Sans en lugar de Space Grotesk
**Contexto.** La guía fija Space Grotesk para titulares. En pantalla, sus rasgos más marcados («y», «g», «a»)
resultaban extraños y restaban claridad, justo en una app que se usa con nervios.
**Decisión.** DM Sans 700: geométrica, sencilla y neutra, coherente con «geométrico, claro y sobrio».
La interfaz sigue en Inter. Se compararon también Plus Jakarta Sans, Manrope, Inter Tight y Sora.
**Coste.** Se aparta de la guía 01/2026; habría que actualizarla si se adopta.

### 17c. «Mutua Solana» en lugar de «Mutua Demo»
El briefing pedía una mutua ficticia llamada «Mutua Demo». El nombre delataba la demo en cada pantalla, así que
se usa otro nombre ficticio, «Mutua Solana», comprobado para que no coincida con una aseguradora real.
No se usa una mutua real para no sugerir un encargo o un respaldo que no existe.

### 18. Logotipo reconstruido en vector
**Contexto.** La guía solo traía el logotipo completo como imagen rasterizada sobre fondo gris.
**Decisión.**
- Se reconstruyó con geometría limpia, ajustando paralelogramos, círculos y elipses a la imagen (coincide en un 98,9 % antes de regularizar).
- Después se regularizó como indica la guía: la «í» con el mismo grosor que las «ll» y el palo de la «a» con grosor constante.
- El símbolo usa las «ll» dentro de una caja cuadrada recta.
- El script está en `scripts/logo-build.py`.

**Coste.** Es una reconstrucción. Para producción convendría el máster vectorial del diseñador.

### 19. Accesibilidad comprobada, no solo declarada
- Etiquetas reales en los formularios.
- Errores asociados con `aria-describedby`, y el foco va al primer campo con error.
- Foco visible y navegación por teclado (los radios son nativos).
- El foco pasa al titular en cada cambio de pantalla.
- `aria-live` para los cambios de estado.
- Respeta `prefers-reduced-motion`.
- La suite e2e pasa axe (WCAG 2.1 A/AA) en las pantallas principales a 360 px y 1280 px, y comprueba que no hay desbordamiento horizontal.

---

## Ingeniería

### 20. Misma arquitectura que SRC
- Vite, React 19, TypeScript estricto y Tailwind v4 con tokens en `@theme`.
- Store propio sobre `useSyncExternalStore` y router por hash para Netlify sin reglas de reescritura.
- Dos entradas: `index.html` (demo y consola) y `conductor.html` (el enlace que mandaría la mutua).
- **Novedad:** sincronización entre pestañas con el evento `storage` y un adaptador `CaseRepository` para cambiar a una API.

### 21. «Escenarios», separados del producto
Igual que los «Test events» de SRC: un botón discreto con borde discontinuo e icono de matraz, en la cabecera
de cada app y nunca junto a las acciones del producto. Permite que llegue una solicitud nueva a la consola,
preparar una incidencia en curso, una solicitud sin fotos, provocar fallos, abrir la vista dividida, volver a la
pantalla inicial y reiniciar los datos. Todo pasa por el mismo repositorio y la misma máquina de estados que la app.

### 22. Pruebas que comprueban comportamiento
- **Vitest:** transiciones válidas e inválidas, rol, asignación única, aclaración, fotos y estado, datos de demo, idempotencia y carreras entre peticiones.
- **Playwright:** el recorrido de aceptación completo con dos pestañas sincronizadas (incluye un doble clic al asignar).
- **Playwright, casos extra:** ayuda sin fotos; error de envío y reintento sin duplicados; ubicación sin geolocalización; datos conservados al retroceder y al cambiar de vista; rama de emergencia; fallo de foto sin cambio de estado; axe.

---

## Medición (propuesta)

Los eventos se registran en `src/lib/analytics.ts`. No salen del navegador y se pueden inspeccionar en
`window.__alligoEvents`. **No hay resultados**: estas métricas habría que medirlas con uso real.

| Evento | Cuándo |
|---|---|
| `request_started` | Pasa la comprobación de seguridad hacia el formulario |
| `emergency_branch_shown` | Se muestra la orientación al 112 |
| `step_completed` (step) | Completa ubicación, detalles o fotos |
| `photos_skipped` / `photo_added` / `photo_upload_failed` | Fotos |
| `request_submitted` | Envío correcto |
| `submit_failed` / `submit_retried` | Error de envío y reintento |
| `clarification_requested` / `clarification_answered` | Aclaraciones |
| `assistance_assigned` / `assistance_en_route` / `case_completed` | Gestión |

| Métrica futura | Numerador / denominador | Límites |
|---|---|---|
| Tasa de finalización | `request_submitted` / `request_started` | Solo cuenta a quien llega al formulario. No ve a quien llamó por teléfono. |
| Abandono por paso | Sesiones que no emiten `step_completed` de un paso / sesiones que lo iniciaron | Recargar o cambiar de dispositivo puede contarse como abandono. |
| Solicitudes que requieren aclaración | Expedientes con `clarification_requested` / expedientes enviados | Depende del criterio de cada gestor. Necesita muestra suficiente. |
| Tiempo hasta asignación | Mediana de `assistance_assigned.at − request_submitted.at` | Mezcla tiempo del gestor y del conductor si hubo aclaración. Conviene medirlo con y sin aclaración. |
| Recuperación de envíos | Envíos correctos tras `submit_failed` / sesiones con `submit_failed` | El error simulado no representa fallos reales de red. |
| Emergencias orientadas | `emergency_branch_shown` / `request_started` + `emergency_branch_shown` | No sabemos si la persona llamó al 112. |

---

## Supuestos y limitaciones

- La conductora de la demo y los expedientes de fondo son inventados. Las fechas se generan relativas al momento de cargar la demo.
- Una sola mutua y un único gestor (sin asignación entre gestores).
- Sin servidor: dos navegadores distintos no comparten datos. En el mismo navegador, las pestañas sí.
- Sin geocodificación inversa ni mapas. La ubicación GPS se guarda como coordenadas.
- La hora estimada se calcula a partir de los minutos que indica el gestor. No viene de ningún proveedor.
- La consola no tiene permisos ni inicio de sesión. Es una demostración.
- Las fotos de ejemplo son ilustraciones, no fotografías reales.

## Añadidos tras la revisión

### 12i. Teléfono de la mutua siempre a mano, pero discreto
La app es el camino principal, pero hay personas que en un momento de estrés prefieren hablar con alguien. El 900 de Mutua Solana aparece como una línea de texto en el inicio, en el seguimiento y en la revisión, nunca como botón principal. El «Llamar» de la grúa marca otra línea (enmascarada, 900 000 111): hablar con el gruista y hablar con la mutua sirven para cosas distintas y no deben parecer el mismo botón.

### 3b. El 112 llama directamente, sin pantalla intermedia
La opción «Sí · Llamar al 112» es el enlace de llamada: un toque y el teléfono pide confirmar. Se eliminó la pantalla «Llama a emergencias» que aparecía después; no aportaba nada en el momento de más tensión. Al volver de la llamada sigue en la misma pantalla, con la opción de pedir la grúa a mano. La tarjeta se destaca con borde y tile coral sobre fondo blanco, en lugar de un bloque índigo que resultaba brusco.

### 17d. Errores de formulario
Borde rojo completo y mensaje justo debajo del campo, en rojo (#C4261D, 5,9:1 sobre blanco), sin icono de alerta. Antes había una franja coral a la izquierda y un triángulo: parecía un fallo visual y el mensaje quedaba lejos del campo. El coral no sirve para texto (no llega a 4,5:1), por eso el error tiene su propio rojo. El mensaje dice qué hacer, así que el color nunca es la única pista.

### 1c. Cada producto, sus escenarios
El panel Escenarios de la consola solo ofrece lo que se ve desde la consola: «Llega una solicitud nueva» e «Incidencia en curso», que abre el caso en la propia consola. Los fallos (envío, foto, sin cobertura) y «Solicitud sin fotos» ocurren en el móvil de la conductora, así que solo aparecen en su app y en la vista dividida. Desde la consola nunca se salta a la app de la conductora.

### 12j. Niños y sillitas
En vías interurbanas (autovía incluida), los menores de 135 cm o menos tienen que ir en sistema de retención infantil también en taxi; los taxis no están obligados a llevarlo y la multa recae en los padres. Por eso «Viajan niños» pasó a dos datos: cuántos niños necesitan sillita (contador, con la pista «135 cm o menos», que es lo que marca la norma, mejor que pedir edades) y si la familia lleva las suyas. El gestor ve «Taxi con 2 sillitas» o «Taxi (llevan sus sillitas)», y la conductora, en el seguimiento, que el taxi va con sillitas. Regla a validar con la DGT y con la red de taxis de la mutua.

### 12k. Póliza: solo lo que importa en carretera
allígo no gestiona la póliza (pagos, renovación, documentos): eso es el área de cliente de la mutua y convertiría una app de emergencia en otra cosa. Sí muestra, en «Tu vehículo», la vigencia y qué incluye la asistencia en cuatro líneas (km de grúa, taxi, coche de sustitución, desde el km 0), que es lo que se pregunta parada en el arcén. El gestor ve lo mismo junto al caso, un aviso si la póliza ha vencido y otro si envía un taxi que la póliza no cubre.

### 12l. Cambios después de enviar: avisos, no edición
Tras enviar, la conductora no edita la solicitud: el gestor puede haber mandado ya la grúa a esa ubicación y un cambio silencioso sería peligroso. Con «Añadir o corregir algo» envía un aviso corto (con atajos: «Me he movido de sitio», «Somos más personas», «El coche ya arranca»). Al gestor le llega como notificación, etiqueta «Aviso nuevo» en la bandeja y un bloque destacado en el caso con «Marcar como visto» y «Llamar»; si la grúa ya va de camino, llega como urgente (naranja). La conductora ve «pendiente de leer» y luego «Visto por el gestor a las…». El aviso nunca cambia el estado: el gestor decide qué ajustar. Para la mutua no supone carga nueva: es el mismo canal que ya atiende por teléfono, pero por escrito y trazado en el historial.

### 17e. Campos al escribir en el móvil
Mientras hay un campo con foco, la barra inferior deja de ser fija y pasa al final del formulario, para que el teclado y la barra no tapen el campo. El foco de los campos es de 2 px en total (borde + 1 px), igual que el estado de error.


### 12m. Sin «llevamos nuestras sillitas»
Se quitó la pregunta: una decisión menos en un momento de estrés. El taxi va siempre con tantas sillitas como niños se indiquen; si la familia lleva las suyas, no estorba. El modelo conserva el campo por si la mutua quiere recuperarlo.

### 17f. «Siguiente paso»: un icono, una columna
Sin iconos: la etiqueta de estado de arriba ya dice en qué punto está el caso. Plazo, «Asignar asistencia» y «¿Falta algún dato?» cuelgan del título en una sola columna. El plazo es una línea secundaria; si está vencido, una etiqueta naranja «Fuera de plazo». Todos los desplegables usan el mismo componente que los campos (altura, borde, foco, flecha) y ocupan todo el ancho, incluido el filtro de la bandeja.

### 15c. Bandeja: «Más urgentes» por defecto
La antigüedad solo se aproxima a la urgencia: una solicitud de hace 5 minutos sin revisar puede apremiar más que una de hace una hora que ya está en camino. El orden por defecto sigue una regla que el gestor puede explicar en una frase: primero los avisos urgentes sin leer (la conductora cambió algo con la grúa en camino), después lo que depende de nosotros por el plazo de su siguiente paso (los vencidos, arriba), luego lo que espera respuesta de la conductora y al final lo cerrado. «Más antiguas» y «Más nuevas» siguen disponibles en el desplegable «Primero» y en la cabecera «Antigüedad».

### 12n. El gestor corrige, la conductora lo ve
Desde el aviso («Corregir datos») o desde el panel Ubicación («Corregir»), el gestor puede cambiar dirección, referencia, personas y niños con sillita. Solo se guardan los cambios reales; si cambia la dirección se descartan las coordenadas GPS antiguas para que el mapa no señale donde el coche ya no está, y la ubicación pasa a «Corregida por el gestor». El aviso queda resuelto y la conductora lee «Visto por el gestor a las 23:37 · ubicación actualizada». El estado del caso nunca cambia por una corrección.

### 12o. Estimación de cada proveedor
El desplegable muestra la estimación de cada proveedor («Grúas Norte Madrid · unos 25 min») y, al elegirlo, rellena la llegada estimada. El gestor puede cambiarla o vaciarla («Pendiente de confirmar»). En producción vendría de la API del proveedor; aquí es una estimación estable por caso.

### 12p. Valoración en dos preguntas
Al completarse, la conductora ve primero «¿Cómo ha ido la asistencia?»: de 1 a 5 y un comentario opcional. Una sola vez; el gestor lo ve en el panel Asistencia y en la cronología. Es el dato de calidad que más le importa a la mutua y cierra el recorrido.

### 17g. Una sola etiqueta de alerta
«Fuera de plazo» y «Aviso urgente» usan la misma etiqueta naranja en bandeja y detalle. Los metadatos de la bandeja son texto («3 personas, 1 niño con sillita», «2 fotos»), sin iconos. El «112» del seguimiento es un enlace de llamada, como en la primera pantalla.

### 17h. Avisos con relleno suave, sin borde
Los avisos (error, éxito, información, neutro) son bloques de color claro sin borde; el icono lleva el color del tono y el texto sigue en tinta oscura para el contraste. El error usa un rojo muy claro y un icono de círculo con exclamación, en lugar del triángulo y la franja coral.

### 17i. Menos etiquetas: la alerta va en el texto
En la bandeja, cada tarjeta lleva solo la etiqueta de estado. «Fuera de plazo» es texto naranja oscuro con un punto, y un aviso de la conductora aparece como una línea con lo que dice («Aviso urgente de María: «Me he movido…»»), que es más útil que una etiqueta. El bloque del aviso en el detalle es un relleno suave sin borde, como el resto de avisos.

### 12q. Póliza vencida: avisar, nunca bloquear
Si la póliza de María ha vencido, la app se lo dice al entrar («Tu póliza venció el 31/10/2026») con un botón para llamar a la mutua, pero no le impide pedir ayuda: alguien parado en la carretera no debe quedarse sin asistencia por un trámite. La mutua decide si la cubre o si tiene coste. En la revisión se le recuerda; el caso viaja con la póliza tal como está, y el gestor ve «Póliza vencida» en la bandeja, en la cobertura del caso y al asignar. Se prueba con el escenario «Póliza vencida».

### 12r. Cuando algo sale mal
Tres situaciones que un producto real tiene que contar bien:
- **La grúa se retrasa.** Tres minutos después de la hora estimada, la cuenta atrás deja paso a «Va con retraso: estaba prevista hacia las 09:30; Mutua Solana está confirmando la nueva hora». En la consola sube arriba como «Grúa con retraso» y el gestor envía la nueva hora en un campo; María la ve marcada como «Con retraso · nueva hora». El mapa no pone la grúa a su lado mientras no ha llegado.
- **No hay grúa disponible.** El gestor lo indica con un enlace y María pasa a «Seguimos buscando grúa», con qué hacer mientras tanto y el 112 a mano, en lugar de un silencio. No es un estado nuevo: sigue «en revisión» y asignar lo resuelve.
- **Ya no necesita ayuda.** Nuevo estado final «Cancelada», al que llegan los dos lados con un motivo (de un toque para María). Si la grúa ya estaba asignada, se le dice a María que avisaremos y al gestor que avise al proveedor. Un caso cancelado no se puede reabrir ni valorar.
Las tres se prueban desde «Escenarios».
