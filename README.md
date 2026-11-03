# allígo — Asistencia al conductor (MVP)

Prototipo funcional de una plataforma B2B2C de asistencia al conductor que contratan las mutuas.
Conecta la experiencia móvil de la persona asegurada con una consola de operaciones para el gestor,
a través de **un mismo expediente**.

Es una **demostración** de portfolio: usa una mutua ficticia («Mutua Solana»), no envía solicitudes reales,
no comprueba coberturas y no moviliza asistencia. Proveedores y tiempos son simulados.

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

Conductor envía → gestor recibe → gestor solicita aclaración → conductor responde → gestor asigna →
conductor ve proveedor y estado actualizado → atención completada.

Para verlo: en la pantalla inicial, «Ver las dos a la vez» abre la app y la consola lado a lado. También
puedes abrir `conductor.html` y `#/gestor` en dos pestañas del mismo navegador: se sincronizan.

**Dos productos.** La app de la conductora y la consola de la mutua son productos separados: ninguno tiene
selector de rol. La conductora entra sin contraseña (la identifica el enlace de su mutua) y arranca en la
primera pregunta. El gestor entra con su cuenta de trabajo (inicio de sesión simulado, ya rellenado).
Las herramientas de presentación están en un botón discreto, «Escenarios».

## Qué funciona hoy

- **Conductor (móvil, desde 360 px):** comprobación de emergencia con orientación al 112 (sin llamadas
  automáticas); solicitud breve en 4 pasos con validación junto al campo; ubicación manual o GPS; fotos
  opcionales con «Añadir más tarde» (añadir, previsualizar, sustituir, eliminar); resumen editable;
  envío con error simulado y reintento sin duplicados; seguimiento que se recupera al reabrir; respuesta a
  aclaraciones; proveedor y hora estimada simulados o «Pendiente de confirmar».
- **Gestor (escritorio):** bandeja con búsqueda por expediente o matrícula, filtro por estado y orden por
  antigüedad; detalle con ubicación, contacto, descripción, fotos, aclaraciones y cronología; solo las cinco
  acciones permitidas y únicamente cuando el estado las admite.
- **Estados:** una máquina de estados única (`src/domain/machine.ts`) valida cada cambio y registra rol y hora.
- **Escenarios** (separados del producto): llega una solicitud nueva, incidencia en curso con un dato
  pendiente, solicitud sin fotos, fallar el próximo envío o foto, vista dividida y reinicio.
- **Persistencia:** expedientes en localStorage, fotos en IndexedDB; sobreviven a la recarga.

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
