// Domain model for an allígo assistance case.
// Pure types: no React, no storage. Both roles read and write the same Case.

export type CaseStatus =
  | 'draft'
  | 'submitted'
  | 'reviewing'
  | 'needs_information'
  | 'assigned'
  | 'en_route'
  | 'on_scene'
  | 'completed'
  | 'cancelled';

/** Who made a change. `sistema` is used for seed data and automatic events. */
export type Role = 'conductor' | 'gestor' | 'sistema';

export type IncidentType = 'averia' | 'accidente' | 'otro';
export type CanContinue = 'si' | 'no' | 'no_se';

export type VehicleType = 'car' | 'van' | 'motorbike';

export interface Vehicle {
  /** From the policy: the driver is never asked. Missing on older records → car. */
  type?: VehicleType;
  plate: string;
  make: string;
  model: string;
  color: string;
  year: number;
  /** Optional photo of the insured vehicle (static asset path). */
  photo?: string;
}

/** What the roadside-assistance cover includes. Only what matters at the roadside, not the whole policy. */
export interface Coverage {
  /** Maximum tow distance included, in km. */
  towKm: number;
  taxi: boolean;
  /** Days of replacement car included (0 = not included). */
  replacementCarDays: number;
  fromKm0: boolean;
}

export interface Policy {
  insurer: 'Solana Mutual';
  number: string;
  holder: string;
  /** Last day of cover (YYYY-MM-DD). */
  validUntil: string;
  coverage: Coverage;
}

export interface Contact {
  name: string;
  phone: string;
}

export interface CaseLocation {
  address: string;
  reference: string;
  /** How the address was obtained. Coordinates are never reverse-geocoded in the demo. */
  source: 'manual' | 'geolocation' | 'demo' | 'gestor';
  coords?: { lat: number; lng: number };
}

export interface Incident {
  /** Empty only while the case is a draft: the driver must choose. */
  type: IncidentType | '';
  canContinue: CanContinue | '';
  description: string;
  /** People in the vehicle, driver included. Missing on older records → treated as 1. */
  occupants?: number;
  /** Children who need a child seat (135 cm or less). By law they need one in a taxi on interurban roads too. */
  children?: number;
  /** The family has its own child seats in the car and will take them. */
  ownSeats?: boolean;
  /** She tapped «Yes · Call 112» before asking for help: someone was hurt or in danger. Ranks the case first. */
  emergencyCalled?: boolean;
  /** If it needs towing, where to. Missing = the nearest suitable workshop. */
  destination?: TowDestination;
  /** Name and town of her usual workshop, when destination is «own». */
  workshop?: string;
}

export type TowDestination = 'nearest' | 'own' | 'dealer' | 'later';

export type PhotoView = 'detalle' | 'general' | 'frontal' | 'trasera' | 'lateral_izq' | 'lateral_der' | 'otra';

export interface PhotoRef {
  id: string;
  view: PhotoView;
  addedAt: string;
  addedBy: Role;
  /** Static URL for seeded demo photos; otherwise the blob lives in IndexedDB under `id`. */
  src?: string;
}

export interface Clarification {
  id: string;
  message: string;
  requestedAt: string;
  answer?: string;
  answeredAt?: string;
  /** When the agent first opened the case after the answer: the driver's two blue ticks. */
  answerSeenAt?: string;
}

/** The tow truck and the person driving it. */
export interface Crew {
  driverName: string;
  truckPlate: string;
  truckType: string;
}

export interface Provider {
  id: string;
  name: string;
  /** Dispatch line the agent calls to confirm the job before assigning it. Fictional. */
  phone: string;
  /** Always true in this prototype: providers are fictional. */
  simulated: true;
}

export interface Assignment {
  providerId: string;
  providerName: string;
  assignedAt: string;
  /** Estimated arrival (ISO). Optional: shown as «To be confirmed» when missing. */
  eta?: string;
  /** A taxi also goes, for occupants the tow truck can't carry. */
  taxi?: boolean;
  /** Which taxi partner was booked, when a taxi goes. */
  taxiCompany?: string;
  crew?: Crew;
  /** The arrival time was moved later after assignment. */
  delayed?: boolean;
}

export type TimelineKind =
  | 'status'
  | 'clarification_requested'
  | 'clarification_answered'
  | 'assigned'
  | 'photo_added'
  | 'photo_removed'
  | 'note'
  | 'driver_update'
  | 'driver_update_seen'
  | 'corrected'
  | 'rated';

export interface TimelineEvent {
  id: string;
  at: string;
  role: Role;
  kind: TimelineKind;
  text: string;
  from?: CaseStatus;
  to?: CaseStatus;
}

export interface DriverUpdate {
  id: string;
  at: string;
  text: string;
  /** Sent while the tow was on its way: the manager sees it as urgent. */
  urgent: boolean;
  seenAt?: string;
  /** What the manager changed because of it, shown to the driver («Location updated»). */
  resolution?: string;
  /** «A photo was sent by mistake»: which one. The agent decides whether to remove it. */
  photoId?: string;
}

/** Fields the manager may correct after sending (after a notice or a call). */
export interface CasePatch {
  address?: string;
  reference?: string;
  occupants?: number;
  children?: number;
}

export interface Case {
  id: string;
  /** Client-generated key: retries of the same submission never create a second case. */
  idempotencyKey: string;
  status: CaseStatus;
  createdAt: string;
  submittedAt?: string;
  updatedAt: string;
  policy: Policy;
  vehicle: Vehicle;
  contact: Contact;
  location: CaseLocation;
  incident: Incident;
  photos: PhotoRef[];
  clarifications: Clarification[];
  assignment?: Assignment;
  /** Things the driver adds or corrects after sending. They never change the case by themselves. */
  updates?: DriverUpdate[];
  /** Why the request was cancelled and by whom (it never reached «completed»). */
  cancellation?: { by: Role; reason: string; code?: import('./cancellation').CancelCode; at: string; afterAssignment: boolean; fromStatus?: CaseStatus; onBehalf?: boolean };
  /** No provider can take it right now: the manager keeps looking. */
  searching?: { since: string; note?: string };
  /** How the driver rated the service, once completed. */
  rating?: { score: 1 | 2 | 3 | 4 | 5; comment?: string; at: string };
  timeline: TimelineEvent[];
  /** Seeded cases are background data for the console; the driver's own case is not. */
  seeded?: boolean;
}

export type CaseAction =
  | { type: 'submit' }
  | { type: 'start_review' }
  | { type: 'request_information'; message: string }
  | { type: 'answer_information'; answer: string }
  | { type: 'assign'; providerId: string; providerName: string; etaMinutes?: number | null; taxi?: boolean; taxiCompany?: string }
  | { type: 'mark_en_route' }
  | { type: 'mark_on_scene' }
  | { type: 'complete' }
  | { type: 'withdraw'; reason: string; code?: import('./cancellation').CancelCode }
  | { type: 'cancel'; reason: string; code?: import('./cancellation').CancelCode }
  | { type: 'reopen' };

export type CaseActionType = CaseAction['type'];

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
