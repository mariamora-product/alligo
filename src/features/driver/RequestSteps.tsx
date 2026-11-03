import { useRef, useState, type FormEvent } from 'react';
import { INCIDENT_LABEL } from '../../domain/labels';
import type { CanContinue, IncidentType } from '../../domain/types';
import { MAX_DESCRIPTION, validateDetails, validateLocation, type DraftErrors } from '../../domain/validation';
import { track } from '../../lib/analytics';
import { navigate } from '../../lib/router';
import { getDevicePosition, LocationError } from '../../lib/location';
import { driverActions, useDriver } from '../../state/driver';
import { IconLocate } from '../../ui/icons';
import { Button, ChoiceGroup, Notice, TextArea, TextField } from '../../ui/primitives';
import { ActionBar, PageHeading, Stepper } from './layout';

/** After a failed submit, move focus to the first invalid field so keyboard and screen-reader users land on it. */
export function focusFirstInvalid(root: HTMLElement | null) {
  requestAnimationFrame(() => {
    const el = root?.querySelector<HTMLElement>('[aria-invalid="true"] input, input[aria-invalid="true"], textarea[aria-invalid="true"]');
    el?.focus();
  });
}

type Geo = 'idle' | 'locating' | 'denied' | 'unavailable' | 'done';
type Found = { accuracyM?: number; readable: boolean };

export function LocationStep() {
  const draft = useDriver((s) => s.draft);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [geo, setGeo] = useState<Geo>('idle');
  const [found, setFound] = useState<Found>({ readable: true });
  const formRef = useRef<HTMLFormElement>(null);
  const loc = draft.location;

  const set = (patch: Partial<typeof loc>) => {
    driverActions.updateDraft({ location: { ...loc, ...patch } });
    if (errors.address && patch.address != null) setErrors(validateLocation({ location: { ...loc, ...patch } }));
  };

  const locate = async () => {
    if (geo === 'locating') return;
    setGeo('locating');
    try {
      const pos = await getDevicePosition();
      driverActions.updateDraft({ location: { ...loc, source: 'geolocation', coords: pos.coords, address: pos.address } });
      setFound({ accuracyM: pos.accuracyM, readable: pos.readable });
      setErrors({});
      setGeo('done');
    } catch (err) {
      setGeo(err instanceof LocationError && err.reason === 'denied' ? 'denied' : 'unavailable');
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs = validateLocation(draft);
    setErrors(errs);
    if (Object.keys(errs).length) return focusFirstInvalid(formRef.current);
    track('step_completed', { step: 'ubicacion', source: loc.source });
    navigate('/conductor/solicitud/detalles');
  };

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex flex-1 flex-col">
      <Stepper current="ubicacion" />
      <PageHeading>¿Dónde estás?</PageHeading>

      <Button variant="secondary" block icon={<IconLocate />} onClick={locate} loading={geo === 'locating'}>
        {geo === 'locating' ? 'Buscando tu posición…' : 'Usar mi ubicación'}
      </Button>
      <div aria-live="polite" className="mt-3 empty:hidden">
        {geo === 'denied' && (
          <Notice tone="neutral">
            No tenemos permiso para usar tu ubicación. Puedes activarlo en los ajustes del navegador o escribir la dirección abajo:
            es suficiente para pedir ayuda.
          </Notice>
        )}
        {geo === 'unavailable' && (
          <Notice tone="neutral">No hemos podido obtener tu posición. Escribe la dirección abajo.</Notice>
        )}
        {geo === 'done' && (
          <Notice tone="neutral">
            {found.readable
              ? 'Hemos añadido tu ubicación. Si no es exacta, corrígela y añade una referencia.'
              : 'Tenemos tu posición, pero no la dirección. Añade una referencia para que te encuentren antes.'}
            {found.accuracyM != null && found.accuracyM > 50 && ` Precisión aproximada: ${found.accuracyM} m.`}
          </Notice>
        )}
      </div>

      <div className="mt-5 flex flex-col gap-5">
        <TextField
          label="Dirección o punto kilométrico"
          hint="Por ejemplo: A-6, km 23, sentido Madrid"
          autoComplete="street-address"
          value={loc.address}
          onChange={(e) => set({ address: e.target.value, source: loc.source === 'geolocation' ? 'geolocation' : 'manual' })}
          error={errors.address}
        />
        <TextField
          label="Referencia"
          optional
          hint="Algo que ayude a encontrarte: una gasolinera, una salida, el color del coche…"
          value={loc.reference}
          onChange={(e) => set({ reference: e.target.value })}
        />
      </div>

      <ActionBar>
        <Button type="submit" variant="primary" size="lg" block>Continuar</Button>
      </ActionBar>
    </form>
  );
}

export function DetailsStep() {
  const draft = useDriver((s) => s.draft);
  const [errors, setErrors] = useState<DraftErrors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const { incident, contact } = draft;

  const update = (next: { incident?: typeof incident; contact?: typeof contact }) => {
    driverActions.updateDraft(next);
    if (Object.keys(errors).length) setErrors(validateDetails({ incident: next.incident ?? incident, contact: next.contact ?? contact }));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs = validateDetails(draft);
    setErrors(errs);
    if (Object.keys(errs).length) return focusFirstInvalid(formRef.current);
    track('step_completed', { step: 'detalles', type: incident.type, canContinue: incident.canContinue });
    navigate('/conductor/solicitud/fotos');
  };

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex flex-1 flex-col">
      <Stepper current="detalles" />
      <PageHeading>¿Qué ha pasado?</PageHeading>
      <div className="flex flex-col gap-6">
        <ChoiceGroup<IncidentType>
          legend="Tipo de incidencia" name="type" value={incident.type} error={errors.type}
          onChange={(type) => update({ incident: { ...incident, type } })}
          options={(['averia', 'accidente', 'otro'] as const).map((v) => ({
            value: v, label: INCIDENT_LABEL[v],
            hint: v === 'averia' ? 'Motor, batería, rueda, combustible…' : v === 'accidente' ? 'Choque o golpe, sin heridos' : 'Llaves, cerradura u otra situación',
          }))}
        />
        <ChoiceGroup<CanContinue>
          legend="¿El coche puede seguir circulando?" name="canContinue" value={incident.canContinue} error={errors.canContinue}
          onChange={(canContinue) => update({ incident: { ...incident, canContinue } })}
          options={(['no', 'si', 'no_se'] as const).map((v) => ({ value: v, label: v === 'si' ? 'Sí' : v === 'no' ? 'No' : 'No lo sé' }))}
          columns={3}
        />
        <TextArea
          label="Cuéntanos brevemente qué ha pasado"
          hint="Con una o dos frases es suficiente."
          rows={3}
          value={incident.description}
          counter={MAX_DESCRIPTION}
          onChange={(e) => update({ incident: { ...incident, description: e.target.value } })}
          error={errors.description}
        />
        <TextField
          label="Teléfono de contacto"
          hint="Te llamaremos a este número si hace falta. Es el de tu póliza; puedes cambiarlo."
          type="tel" inputMode="tel" autoComplete="tel"
          value={contact.phone}
          onChange={(e) => update({ contact: { ...contact, phone: e.target.value } })}
          error={errors.phone}
        />
      </div>
      <ActionBar>
        <Button type="submit" variant="primary" size="lg" block>Continuar</Button>
      </ActionBar>
    </form>
  );
}

