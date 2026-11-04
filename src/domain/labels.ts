import type { CanContinue, CaseStatus, IncidentType, PhotoView, Role } from './types';

/**
 * All user-facing status language lives here, so both roles describe the same
 * state consistently. `driver` is the exact copy from the brief.
 */
export const STATUS_COPY: Record<CaseStatus, { driver: string; manager: string; next: string; icon: StatusIcon }> = {
  draft: {
    driver: 'Solicitud sin enviar',
    manager: 'Borrador',
    next: 'Revisa los datos y envía la solicitud.',
    icon: 'draft',
  },
  submitted: {
    driver: 'Solicitud recibida',
    manager: 'Recibida',
    next: 'Un gestor de Mutua Solana va a revisarla. No hace falta que mantengas esta pantalla abierta.',
    icon: 'inbox',
  },
  reviewing: {
    driver: 'Estamos revisando tu solicitud',
    manager: 'En revisión',
    next: 'Si falta algún dato te lo pediremos aquí. Después te diremos qué asistencia va a ir.',
    icon: 'review',
  },
  needs_information: {
    driver: 'Necesitamos un dato más',
    manager: 'Esperando respuesta',
    next: 'Responde a la pregunta del gestor. En cuanto lo hagas, seguimos con tu solicitud.',
    icon: 'question',
  },
  assigned: {
    driver: 'Asistencia asignada',
    manager: 'Asignada',
    next: 'El proveedor confirmará la salida. Te avisaremos aquí cuando esté en camino.',
    icon: 'assigned',
  },
  en_route: {
    driver: 'Asistencia en camino',
    manager: 'En camino',
    next: 'Quédate en un lugar seguro, fuera de la calzada, hasta que llegue.',
    icon: 'truck',
  },
  completed: {
    driver: 'Atención completada',
    manager: 'Completada',
    next: 'La asistencia ha terminado. Si necesitas algo más, contacta con Mutua Solana.',
    icon: 'done',
  },
  cancelled: {
    driver: 'Solicitud cancelada',
    manager: 'Cancelada',
    next: 'No va a ir ninguna asistencia. Si vuelves a necesitar ayuda, pídela de nuevo desde el inicio.',
    icon: 'cancelled',
  },
};

export type StatusIcon = 'draft' | 'inbox' | 'review' | 'question' | 'assigned' | 'truck' | 'done' | 'cancelled';

/** Order used for the driver's progress indicator. needs_information is a detour of reviewing. */
export const DRIVER_PROGRESS: CaseStatus[] = ['submitted', 'reviewing', 'assigned', 'en_route', 'completed'];

export const INCIDENT_LABEL: Record<IncidentType, string> = {
  averia: 'Avería',
  accidente: 'Accidente',
  otro: 'Otro',
};

export const CAN_CONTINUE_LABEL: Record<CanContinue, string> = {
  si: 'Sí, puede circular',
  no: 'No puede circular',
  no_se: 'No lo sé',
};

export const PHOTO_VIEW_LABEL: Record<PhotoView, string> = {
  frontal: 'Parte delantera',
  trasera: 'Parte trasera',
  lateral_izq: 'Lateral izquierdo',
  lateral_der: 'Lateral derecho',
  detalle: 'Daño o avería de cerca',
  general: 'El coche entero',
  otra: 'Otra foto',
};

/** Only the two photos that help the manager most; any others are optional extras. */
export const SUGGESTED_VIEWS: PhotoView[] = ['detalle', 'general'];

export const ROLE_LABEL: Record<Role, string> = {
  conductor: 'Conductor',
  gestor: 'Gestor',
  sistema: 'Sistema',
};
