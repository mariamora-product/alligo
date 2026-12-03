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
    track('step_completed', { step: 'location', source: loc.source });
    navigate('/driver/request/details');
  };

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex flex-1 flex-col">
      <Stepper current="location" />
      <PageHeading>Where are you?</PageHeading>

      <Button variant="secondary" block icon={<IconLocate />} onClick={locate} loading={geo === 'locating'}>
        {geo === 'locating' ? 'Finding your position…' : 'Use my location'}
      </Button>
      <p className="mt-2 text-[14px] text-ink-2">We only use your location to send you help. We don’t keep it once the service is over.</p>
      <div aria-live="polite" className="mt-3 empty:hidden">
        {geo === 'denied' && (
          <Notice tone="neutral">
            We don’t have permission to use your location. You can turn it on in your browser settings or type the address below:
            that’s enough to ask for help.
          </Notice>
        )}
        {geo === 'unavailable' && (
          <Notice tone="neutral">We couldn’t get your position. Type the address below.</Notice>
        )}
        {geo === 'done' && (
          <Notice tone="neutral">
            {found.readable
              ? 'We’ve added your location. If it isn’t exact, correct it and add a landmark.'
              : 'We have your position but not the address. Add a landmark so they find you sooner.'}
            {found.accuracyM != null && found.accuracyM > 50 && ` Approximate accuracy: ${found.accuracyM} m.`}
          </Notice>
        )}
      </div>

      <div className="mt-5 flex flex-col gap-5">
        <TextField
          label="Address or kilometre point"
          hint="For example: A-6, km 23, towards Madrid"
          autoComplete="street-address"
          value={loc.address}
          onChange={(e) => set({ address: e.target.value, source: loc.source === 'geolocation' ? 'geolocation' : 'manual' })}
          error={errors.address}
        />
        <TextField
          label="Landmark"
          optional
          hint="Anything that helps us find you: a petrol station, an exit, the colour of the car…"
          value={loc.reference}
          onChange={(e) => set({ reference: e.target.value })}
        />
      </div>

      <ActionBar>
        <Button type="submit" variant="primary" size="lg" block>Continue</Button>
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
        <legend className="mb-1 text-[15px] font-semibold text-ink">How many people are in the car?</legend>
        <p id="occ-hint" className="mb-2 text-[15px] text-ink-2">Including you. It helps us know whether a taxi is needed as well as the tow.</p>
        <Counter value={occupants} min={1} max={9} unit={['person', 'people']} less="One person fewer" more="One more person"
          describedBy="occ-hint" onChange={setPeople} />
      </div>
      {occupants > 1 && (
        <div>
          <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[var(--radius-ui)] border border-line-strong bg-surface px-3.5 py-2.5 hover:bg-hover active:bg-pressed has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-indigo">
            <input type="checkbox" checked={children > 0}
              onChange={(e) => onChange({ occupants, children: e.target.checked ? 1 : 0, ownSeats: false })}
              className="size-5 shrink-0 accent-[var(--color-indigo)] focus:outline-none" />
            <span>
              <span className="block text-[16px] font-medium leading-5">Children who need a child seat</span>
              <span className="block text-[14px] text-ink-2">135 cm tall or under</span>
            </span>
          </label>
          {children > 0 && (
            <div className="mt-2 rounded-[var(--radius-ui)] border border-line bg-surface p-3.5">
              <p id="kids-hint" className="mb-2 text-[15px] font-semibold text-ink">How many?</p>
              <Counter value={children} min={1} max={occupants - 1} unit={['child', 'children']} less="One child fewer" more="One more child"
                describedBy="kids-hint" onChange={(k) => onChange({ occupants, children: k, ownSeats: false })} />
              <p className="mt-2 text-[14px] text-ink-2">Outside towns, child seats are required in taxis too. We’ll ask for one that has them.</p>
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
    track('step_completed', { step: 'details', type: incident.type, canContinue: incident.canContinue });
    navigate('/driver/request/photos');
  };

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex flex-1 flex-col">
      <Stepper current="details" />
      <PageHeading>What happened?</PageHeading>
      <div className="flex flex-col gap-6">
        <ChoiceGroup<IncidentType>
          legend="Type of problem" name="type" value={incident.type} error={errors.type}
          onChange={(type) => update({ incident: { ...incident, type } })}
          options={(['averia', 'accidente', 'otro'] as const).map((v) => ({
            value: v, label: INCIDENT_LABEL[v],
            hint: v === 'averia' ? 'Engine, battery, tyre, fuel…' : v === 'accidente' ? 'Collision or bump, no injuries' : 'Keys, lock or something else',
          }))}
        />
        <ChoiceGroup<CanContinue>
          legend="What do you think it needs?" name="canContinue" value={incident.canContinue} error={errors.canContinue}
          onChange={(canContinue) => update({ incident: { ...incident, canContinue } })}
          options={[
            { value: 'no', label: 'A tow', hint: 'It won’t move, or it isn’t safe to drive' },
            { value: 'si', label: 'A fix here', hint: 'Battery, tyre, fuel or keys' },
            { value: 'no_se', label: 'I’m not sure', hint: 'The agent will decide with you' },
          ]}
        />
        <Occupants
          value={{ occupants: incident.occupants ?? 1, children: incident.children ?? 0, ownSeats: !!incident.ownSeats }}
          onChange={(p) => update({ incident: { ...incident, ...p } })}
        />
        <TextArea
          label="Briefly tell us what happened"
          hint="One or two sentences is enough."
          rows={3}
          value={incident.description}
          counter={MAX_DESCRIPTION}
          onChange={(e) => update({ incident: { ...incident, description: e.target.value } })}
          error={errors.description}
        />
        <TextField
          label="Contact phone"
          hint="We’ll call this number if needed. It’s the one on your policy; you can change it."
          type="tel" inputMode="tel" autoComplete="tel"
          value={contact.phone}
          onChange={(e) => update({ contact: { ...contact, phone: e.target.value } })}
          error={errors.phone}
        />
      </div>
      <ActionBar>
        <Button type="submit" variant="primary" size="lg" block>Continue</Button>
      </ActionBar>
    </form>
  );
}

