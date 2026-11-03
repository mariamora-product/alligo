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
      <p className="mt-2 text-[13px] text-ink-2">Solo usamos tu ubicación para enviarte ayuda. No la guardamos cuando termina la asistencia.</p>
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

/** People in the car: a stepper (no typing) and one checkbox. Used to decide whether a taxi goes too. */
function Counter({ value, min, max, unit, less, more, describedBy, onChange }: {
  value: number; min: number; max: number; unit: [string, string]; less: string; more: string; describedBy?: string; onChange: (n: number) => void;
}) {
  return (
    <div className="flex items-center gap-3" role="group" aria-describedby={describedBy}>
      <Button variant="secondary" className="w-12 px-0 text-[22px]" aria-label={less} disabled={value <= min} onClick={() => onChange(value - 1)}>−</Button>
      <output aria-live="polite" className="min-w-24 text-center text-[17px] font-semibold tabular">
        {value} {value === 1 ? unit[0] : unit[1]}
      </output>
      <Button variant="secondary" className="w-12 px-0 text-[22px]" aria-label={more} disabled={value >= max} onClick={() => onChange(value + 1)}>+</Button>
    </div>
  );
}

type People = { occupants: number; children: number; ownSeats: boolean };

function Occupants({ value, onChange }: { value: People; onChange: (p: People) => void }) {
  const { occupants, children, ownSeats } = value;
  const setPeople = (n: number) => {
    const total = Math.min(9, Math.max(1, n));
    onChange({ occupants: total, children: Math.min(children, total - 1), ownSeats });
  };
  return (
    <fieldset className="flex flex-col gap-4">
      <div>
        <legend className="mb-1 text-[14px] font-semibold text-ink">¿Cuántas personas vais en el coche?</legend>
        <p id="occ-hint" className="mb-2 text-[14px] text-ink-2">Contándote a ti. Nos ayuda a saber si hace falta un taxi además de la grúa.</p>
        <Counter value={occupants} min={1} max={9} unit={['persona', 'personas']} less="Una persona menos" more="Una persona más"
          describedBy="occ-hint" onChange={setPeople} />
      </div>
      {occupants > 1 && (
        <div>
          <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[var(--radius-ui)] border border-line-strong bg-surface px-3.5 py-2.5 hover:bg-soft has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-indigo">
            <input type="checkbox" checked={children > 0}
              onChange={(e) => onChange({ occupants, children: e.target.checked ? 1 : 0, ownSeats: false })}
              className="size-5 shrink-0 accent-[var(--color-indigo)] focus:outline-none" />
            <span>
              <span className="block text-[15px] font-medium leading-5">Viajan niños que necesitan sillita</span>
              <span className="block text-[13px] text-ink-2">Los que miden 135 cm o menos</span>
            </span>
          </label>
          {children > 0 && (
            <div className="mt-2 rounded-[var(--radius-ui)] border border-line bg-surface p-3.5">
              <p id="kids-hint" className="mb-2 text-[14px] font-semibold text-ink">¿Cuántos?</p>
              <Counter value={children} min={1} max={occupants - 1} unit={['niño', 'niños']} less="Un niño menos" more="Un niño más"
                describedBy="kids-hint" onChange={(k) => onChange({ occupants, children: k, ownSeats })} />
              <label className="mt-3 flex min-h-12 cursor-pointer items-center gap-3 rounded-[var(--radius-ui)] border border-line-strong bg-surface px-3.5 py-2.5 hover:bg-soft has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-indigo">
                <input type="checkbox" checked={ownSeats} onChange={(e) => onChange({ occupants, children, ownSeats: e.target.checked })}
                  className="size-5 shrink-0 accent-[var(--color-indigo)] focus:outline-none" />
                <span>
                  <span className="block text-[15px] font-medium leading-5">Llevamos nuestras sillitas en el coche</span>
                  <span className="block text-[13px] text-ink-2">Fuera de la ciudad son obligatorias también en taxi. Si no las lleváis, pedimos un taxi que las tenga.</span>
                </span>
              </label>
            </div>
          )}
        </div>
      )}
    </fieldset>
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
        <Occupants
          value={{ occupants: incident.occupants ?? 1, children: incident.children ?? 0, ownSeats: !!incident.ownSeats }}
          onChange={(p) => update({ incident: { ...incident, ...p } })}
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

