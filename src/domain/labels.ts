import type { Case, CanContinue, CaseStatus, IncidentType, PhotoView, Role } from './types';

/**
 * All user-facing status language lives here, so both roles describe the same
 * state consistently. `driver` is the exact copy from the brief.
 */
/**
 * One vocabulary on both sides: the driver sees the same status names as the agent («In review», «On the way»), so
 * they match when they talk on the phone. Only «Awaiting your reply» adds who is being waited on.
 */
export const STATUS_COPY: Record<CaseStatus, { driver: string; manager: string; next: string; icon: StatusIcon }> = {
  draft: {
    driver: 'Request not sent',
    manager: 'Draft',
    next: 'Check the details and send the request.',
    icon: 'draft',
  },
  submitted: {
    driver: 'Received',
    manager: 'Received',
    next: 'A Solana Mutual agent will review it. You don’t need to keep this screen open.',
    icon: 'inbox',
  },
  reviewing: {
    driver: 'In review',
    manager: 'In review',
    next: 'If we need anything else, we’ll ask here. Then we’ll tell you what help is coming.',
    icon: 'review',
  },
  needs_information: {
    driver: 'Awaiting your reply',
    manager: 'Awaiting reply',
    next: 'Reply to the agent’s question. As soon as you do, we’ll carry on with your request.',
    icon: 'question',
  },
  assigned: {
    driver: 'Assigned',
    manager: 'Assigned',
    next: 'We’ll let you know here as soon as help sets off.',
    icon: 'assigned',
  },
  en_route: {
    driver: 'On the way',
    manager: 'On the way',
    next: 'Stay somewhere safe, off the road, until it arrives.',
    icon: 'truck',
  },
  on_scene: {
    driver: 'Arrived',
    manager: 'Arrived',
    next: 'Your tow is with you. If you want the car taken to your own workshop, tell the driver now.',
    icon: 'here',
  },
  completed: {
    driver: 'Completed',
    manager: 'Completed',
    next: 'The service is over. If you need anything else, contact Solana Mutual.',
    icon: 'done',
  },
  cancelled: {
    driver: 'Cancelled',
    manager: 'Cancelled',
    next: 'No help will be sent. If you need help again, ask from the home screen.',
    icon: 'cancelled',
  },
};

export type StatusIcon = 'draft' | 'inbox' | 'review' | 'question' | 'assigned' | 'truck' | 'here' | 'done' | 'cancelled';

/** Order used for the driver's progress indicator. needs_information is a detour of reviewing. */
export const DRIVER_PROGRESS: CaseStatus[] = ['submitted', 'reviewing', 'assigned', 'en_route', 'on_scene', 'completed'];

export const INCIDENT_LABEL: Record<IncidentType, string> = {
  averia: 'Breakdown',
  accidente: 'Accident',
  otro: 'Other',
};

/** Where the tow takes the car, in words both sides read the same way. */
export function destinationLabel(i: { destination?: import('./types').TowDestination; workshop?: string }, make: string) {
  if (i.destination === 'own') return i.workshop?.trim() ? `Own workshop: ${i.workshop.trim()}` : 'Own usual workshop (ask which)';
  if (i.destination === 'dealer') return `Nearest ${make} dealer`;
  if (i.destination === 'later') return 'Not decided: ask the driver before the tow sets off';
  return 'Nearest suitable workshop';
}
/** Towing only matters when the car can't be driven, or she isn't sure. */
export const needsTowAnswer = (i: { canContinue: string }) => i.canContinue === 'no' || i.canContinue === 'no_se';

export const VEHICLE_TYPE_LABEL: Record<import('./types').VehicleType, string> = { car: 'Car', van: 'Van', motorbike: 'Motorbike' };
export const vehicleTypeLabel = (v: { type?: import('./types').VehicleType }) => VEHICLE_TYPE_LABEL[v.type ?? 'car'];

export const CAN_CONTINUE_LABEL: Record<CanContinue, string> = {
  si: 'Could be fixed on the spot',
  no: 'Needs a tow',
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

/** What each status means for the agent, in one line: the tooltip on a status in the inbox. */
export const STATUS_MEANING: Partial<Record<CaseStatus, string>> = {
  submitted: 'New request. Nobody has looked at it yet.',
  reviewing: 'An agent is checking the cover and the details.',
  needs_information: 'We asked the driver something and are waiting for the reply.',
  assigned: 'Help is booked but hasn’t set off yet.',
  en_route: 'Help is on its way to the car.',
  on_scene: 'Help is with the car.',
  completed: 'The service is done.',
  cancelled: 'Closed without a service.',
};

/**
 * What is coming for her, in her words: «tow» or «repair van» (a crew that fixes it on the spot). Before a crew is
 * known, from what she said it needs. The card's heading stays generic («Your assistance»); sentences name the thing.
 */
export const HelpNoun = (c: Pick<Case, 'assignment' | 'incident'>) => (helpNoun(c) === 'tow' ? 'Tow' : 'Repair van');
export function helpNoun(c: Pick<Case, 'assignment' | 'incident'>): 'tow' | 'repair van' {
  const t = c.assignment?.crew?.truckType;
  if (t) return t === 'Mobile repair van' ? 'repair van' : 'tow';
  return c.incident.canContinue === 'si' ? 'repair van' : 'tow';
}
