import type { Case } from './types';

/**
 * Field validation for the driver's request. Messages are written to be shown
 * next to the field. Only what the case actually needs is required.
 */
export type DraftField = 'address' | 'type' | 'canContinue' | 'description' | 'phone';
export type DraftErrors = Partial<Record<DraftField, string>>;

export const MAX_DESCRIPTION = 280;

export function validateLocation(c: Pick<Case, 'location'>): DraftErrors {
  const e: DraftErrors = {};
  if (c.location.address.trim().length < 5) e.address = 'Tell us where you are: street, road and kilometre, or a landmark.';
  return e;
}

export function validateDetails(c: Pick<Case, 'incident' | 'contact'>): DraftErrors {
  const e: DraftErrors = {};
  if (!c.incident.type) e.type = 'Choose what kind of problem it is.';
  if (!c.incident.canContinue) e.canContinue = 'Tell us whether the car can still be driven. If you’re not sure, choose “I don’t know”.';
  const d = c.incident.description.trim();
  if (d.length < 5) e.description = 'Tell us in a few words what happened.';
  else if (d.length > MAX_DESCRIPTION) e.description = `Use ${MAX_DESCRIPTION} characters at most.`;
  const digits = c.contact.phone.replace(/[^\d]/g, '');
  if (digits.length < 9 || digits.length > 15) e.phone = 'Enter a phone number with at least 9 digits so we can call you.';
  return e;
}

export function validateDraft(c: Pick<Case, 'location' | 'incident' | 'contact'>): DraftErrors {
  return { ...validateLocation(c), ...validateDetails(c) };
}

export const hasErrors = (e: DraftErrors) => Object.keys(e).length > 0;
