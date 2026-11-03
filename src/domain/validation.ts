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
  if (c.location.address.trim().length < 5) e.address = 'Escribe dónde estás: calle, carretera y kilómetro, o un punto de referencia.';
  return e;
}

export function validateDetails(c: Pick<Case, 'incident' | 'contact'>): DraftErrors {
  const e: DraftErrors = {};
  if (!c.incident.type) e.type = 'Elige qué tipo de incidencia es.';
  if (!c.incident.canContinue) e.canContinue = 'Indica si el coche puede seguir circulando. Si no lo sabes, elige «No lo sé».';
  const d = c.incident.description.trim();
  if (d.length < 5) e.description = 'Cuéntanos en pocas palabras qué ha pasado.';
  else if (d.length > MAX_DESCRIPTION) e.description = `Usa como máximo ${MAX_DESCRIPTION} caracteres.`;
  const digits = c.contact.phone.replace(/[^\d]/g, '');
  if (digits.length < 9 || digits.length > 15) e.phone = 'Escribe un teléfono de al menos 9 cifras para que podamos llamarte.';
  return e;
}

export function validateDraft(c: Pick<Case, 'location' | 'incident' | 'contact'>): DraftErrors {
  return { ...validateLocation(c), ...validateDetails(c) };
}

export const hasErrors = (e: DraftErrors) => Object.keys(e).length > 0;
