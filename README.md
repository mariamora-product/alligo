# allígo — Asistencia al conductor (MVP)

Prototipo funcional de una plataforma B2B2C de asistencia al conductor que contratan las mutuas.
Conecta la experiencia móvil de la persona asegurada con una consola de operaciones para el gestor,
a través de **un mismo expediente**.

Es un proyecto de portfolio: usa una mutua ficticia («Mutua Solana»), no envía solicitudes reales ni
moviliza asistencia. Proveedores, tripulaciones, coberturas y tiempos son datos inventados.

## En vivo

- Pantalla inicial («¿Qué quieres ver?»): https://alligo-demo.netlify.app
- App de la conductora (móvil): https://alligo-demo.netlify.app/conductor.html
- Consola de la mutua (escritorio, con inicio de sesión): https://alligo-demo.netlify.app/#/gestor

Desplegado en Netlify desde `main` (configuración en `netlify.toml`).

## Arrancar

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # máquina de estados, reglas y repositorio (Vitest)
npm run test:e2e   # recorrido de aceptación + accesibilidad (Playwright + axe)
npm run build      # build de producción → dist/
```

No hace falta ninguna clave ni dato real.

## Recorrido de aceptación

Conductora envía → gestor recibe → gestor pide un dato → conductora responde → gestor asigna (con su
estimación y, si hace falta, taxi con sillitas) → conductora ve la grúa acercarse → la conductora avisa de
un cambio y el gestor corrige los datos → atención completada → valoración.

Para verlo: en la pantalla inicial, «Ver las dos a la vez» abre la app y la consola lado a lado. También
puedes abrir `conductor.html` y `#/gestor` en dos pestañas del mismo navegador: se sincronizan.

**Dos productos.** La app de la conductora y la consola de la mutua son productos separados: ninguno tiene
selector de rol. La conductora entra sin contraseña (la identifica el enlace de su mutua). El gestor entra
con su cuenta de trabajo (inicio de sesión simulado, ya rellenado). Las herramientas de presentación están
en un botón discreto, «Escenarios», y cada producto muestra solo las suyas.

## Qué funciona hoy

**Conductora (móvil, desde 360 px; instalable como app)**
- Inicio con su coche, la vigencia de la póliza y qué incluye la asistencia (plegado), el teléfono de la
  mutua siempre a mano y «Necesito asistencia» en una barra fija abajo.
- «¿Hay alguien herido o en peligro inmediato?»: «Sí» llama al 112 en un toque (el teléfono pide confirmar).
- Solicitud en 4 pasos: ubicación por GPS real (con permiso) o escrita; tipo, si puede circular, personas y
  niños que necesitan sillita; fotos opcionales (2 sugeridas, de cámara o galería); revisión y envío.
- Envío sin conexión: se guarda en cola y sale solo al recuperar la señal. Reintento sin duplicados.
- Seguimiento: estado con plazo orientativo de cada paso, grúa asignada con conductor, matrícula y llamada,
  mapa con la grúa acercándose y cuenta atrás, taxi con sillitas, preguntas del gestor, avisos
  («Añadir o corregir algo») con su estado de lectura, y valoración al terminar.
- Notificaciones del navegador para los cambios que hace el gestor.

**Gestor (escritorio y móvil)**
- Bandeja con búsqueda, filtro por estado y orden «Más urgentes» (por defecto), «Más antiguas» o «Más
  nuevas»; etiquetas «Nueva», «Aviso nuevo/urgente» y «Fuera de plazo».
- Detalle: siguiente paso con su plazo; asignación con la estimación de cada proveedor y sugerencia de taxi;
  aclaraciones con preguntas frecuentes; avisos de la conductora con «Marcar como visto», «Corregir datos» y
  «Llamar»; ubicación con mapa; cobertura de la póliza; valoración; cronología con rol y hora.

**Debajo**
- Una máquina de estados única (`src/domain/machine.ts`) valida cada cambio de estado. Avisos, correcciones,
  fotos y valoración nunca cambian el estado.
- Persistencia en localStorage (expedientes) e IndexedDB (fotos), sincronizada entre pestañas.
- Pruebas: 26 unitarias (Vitest) y 19 de recorrido con auditoría WCAG 2.1 AA (Playwright + axe).

**Escenarios**
- Consola: llega una solicitud nueva, incidencia en curso, aviso urgente de la conductora.
- App: incidencia en curso, aviso urgente, solicitud sin fotos y provocar errores (envío, foto, sin cobertura).
- Comunes: vista dividida (escritorio), volver a la pantalla inicial y reiniciar datos.

## Estructura

Misma organización que Smart Rodent Control:

```
src/
  domain/      tipos, máquina de estados, validación, textos de estado, datos de demo (puro, testeado)
  state/       repositorio (adaptador local → API), estado del conductor, controles de demo, reinicio
  lib/         store con sincronización entre pestañas, router por hash, fotos (IndexedDB), medición, tiempo
  ui/          primitivas del sistema de diseño, iconos, avisos, miniaturas de fotos
  app/         cabecera de la consola, escenarios
  features/    driver (conductor), manager (gestor, inicio de sesión), demo (pantalla inicial, vista dividida)
e2e/           recorrido de aceptación, casos de error y auditoría axe
public/brand/  logotipo y símbolo en SVG (reconstruidos desde la guía; ver scripts/logo-build.py)
```

Más información:
- `DESIGN_DECISIONS.md`: decisiones de producto, UX e ingeniería, supuestos y propuesta de medición.
- `DATA_SOURCES.md`: datos de demo, cómo se guardan las fotos y qué ocurre al recargar.
