import type { CanContinue, CaseStatus, IncidentType, PhotoView, Role } from './types';

/**
 * All user-facing status language lives here, so both roles describe the same
 * state consistently. `driver` is the exact copy from the brief.
 */
export const STATUS_COPY: Record<CaseStatus, { driver: string; manager: string; next: string; icon: StatusIcon }> = {
  draft: {
    driver: 'Request not sent',
    manager: 'Draft',
    next: 'Check the details and send the request.',
    icon: 'draft',
  },
  submitted: {
    driver: 'Request received',
    manager: 'Received',
    next: 'A Solana Mutual agent will review it. You don’t need to keep this screen open.',
    icon: 'inbox',
  },
  reviewing: {
    driver: 'We’re reviewing your request',
    manager: 'In review',
    next: 'If we need anything else, we’ll ask here. Then we’ll tell you what help is coming.',
    icon: 'review',
  },
  needs_information: {
    driver: 'We need one more detail',
    manager: 'Awaiting reply',
    next: 'Answer the agent’s question. As soon as you do, we’ll carry on with your request.',
    icon: 'question',
  },
  assigned: {
    driver: 'Help assigned',
    manager: 'Assigned',
    next: 'The provider will confirm when they set off. We’ll let you know here when they’re on the way.',
    icon: 'assigned',
  },
  en_route: {
    driver: 'Help on the way',
    manager: 'On the way',
    next: 'Stay somewhere safe, off the road, until it arrives.',
    icon: 'truck',
  },
  completed: {
    driver: 'Service completed',
    manager: 'Completed',
    next: 'The service is over. If you need anything else, contact Solana Mutual.',
    icon: 'done',
  },
  cancelled: {
    driver: 'Request cancelled',
    manager: 'Cancelled',
    next: 'No help will be sent. If you need help again, ask from the home screen.',
    icon: 'cancelled',
  },
};

export type StatusIcon = 'draft' | 'inbox' | 'review' | 'question' | 'assigned' | 'truck' | 'done' | 'cancelled';

/** Order used for the driver's progress indicator. needs_information is a detour of reviewing. */
export const DRIVER_PROGRESS: CaseStatus[] = ['submitted', 'reviewing', 'assigned', 'en_route', 'completed'];

export const INCIDENT_LABEL: Record<IncidentType, string> = {
  averia: 'Breakdown',
  accidente: 'Accident',
  otro: 'Other',
};

export const CAN_CONTINUE_LABEL: Record<CanContinue, string> = {
  si: 'Yes, it can be driven',
  no: 'Can’t be driven',
  no_se: 'Not sure',
};

export const PHOTO_VIEW_LABEL: Record<PhotoView, string> = {
  frontal: 'Front',
  trasera: 'Back',
  lateral_izq: 'Left side',
  lateral_der: 'Right side',
  detalle: 'Close-up of the damage',
  general: 'The whole car',
  otra: 'Other photo',
};

/** Only the two photos that help the manager most; any others are optional extras. */
export const SUGGESTED_VIEWS: PhotoView[] = ['detalle', 'general'];

export const ROLE_LABEL: Record<Role, string> = {
  conductor: 'Driver',
  gestor: 'Agent',
  sistema: 'System',
};
