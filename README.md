# allígo — Asistencia al conductor (MVP)

Prototipo funcional de una plataforma B2B2C de asistencia al conductor que contratan las mutuas.
Conecta la experiencia móvil de la persona asegurada con una consola de operaciones para el gestor,
a través de **un mismo expediente**.

Es una **demostración** de portfolio: usa una mutua ficticia («Mutua Demo»), no envía solicitudes reales,
no comprueba coberturas y no moviliza asistencia. Proveedores y tiempos son simulados.

## En vivo

- Demo completa (inicio, selector de rol, vista dividida): https://alligo-demo.netlify.app
- Enlace que enviaría la mutua (solo conductor, móvil): https://alligo-demo.netlify.app/conductor.html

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

Para verlo: **Inicio → «Probar caso de ejemplo»** (abre la vista dividida en escritorio), o abre
`#/conductor` y `#/gestor` en dos pestañas del mismo navegador: se sincronizan.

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
- **Controles de demo** (separados del producto): fallar el próximo envío, fallar la próxima foto, caso de
  ejemplo, caso sin fotos y reinicio.
- **Persistencia:** expedientes en localStorage, fotos en IndexedDB; sobreviven a la recarga.

## Estructura

Misma organización que Smart Rodent Control:

```
src/
  domain/      tipos, máquina de estados, validación, textos de estado, datos de demo (puro, testeado)
  state/       repositorio (adaptador local → API), estado del conductor, controles de demo, reinicio
  lib/         store con sincronización entre pestañas, router por hash, fotos (IndexedDB), medición, tiempo
  ui/          primitivas del sistema de diseño, iconos, avisos, miniaturas de fotos
  app/         shell de la demo, controles de demo
  features/    driver (conductor), manager (gestor), demo (inicio, vista dividida), about
e2e/           recorrido de aceptación, casos de error y auditoría axe
public/brand/  logotipo y símbolo en SVG (reconstruidos desde la guía; ver scripts/logo-build.py)
```

Más información:
- `DESIGN_DECISIONS.md`: decisiones de producto, UX e ingeniería, supuestos y propuesta de medición.
- `DATA_SOURCES.md`: datos de demo, cómo se guardan las fotos y qué ocurre al recargar.
