import { useRef, useState, type ReactNode } from 'react';
import { CAN_CONTINUE_LABEL, INCIDENT_LABEL, PHOTO_VIEW_LABEL } from '../../domain/labels';
import { validateDraft } from '../../domain/validation';
import { occupantsLabel } from '../../domain/occupants';
import { track } from '../../lib/analytics';
import { Link, navigate } from '../../lib/router';
import { driverActions, useDriver } from '../../state/driver';
import { IconEdit, IconSend } from '../../ui/icons';
import { Button, Notice, Spinner } from '../../ui/primitives';
import { isOnline } from '../../lib/network';
import { INSURER_PHONE } from '../../domain/providers';
import { DEMO_DRIVER } from '../../domain/seed';
import { policyActive } from '../../domain/policy';
import { useDriverPolicy } from '../../state/demo';
import { PhotoThumb } from '../../ui/PhotoThumb';
import { ActionBar, PageHeading, Stepper } from './layout';

function Block({ title, edit, children }: { title: string; edit?: string; children: ReactNode }) {
  return (
    <section className="border-b border-line py-4 first:pt-0">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[17px] font-bold">{title}</h2>
        {edit && (
          <Link to={edit} className="-mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-ui)] px-2 text-[15px] font-semibold hover:bg-soft"
            aria-label={`Edit ${title.toLowerCase()}`}>
            <IconEdit size={18} /> Edit
          </Link>
        )}
      </div>
      <div className="mt-1.5 text-[15px]">{children}</div>
    </section>
  );
}

export function ReviewStep() {
  const draft = useDriver((s) => s.draft);
  const queued = useDriver((s) => !!s.queuedAt);
  const lapsed = !policyActive(useDriverPolicy(DEMO_DRIVER.policy));
  const [state, setState] = useState<'idle' | 'sending' | 'failed'>('idle');
  const attempts = useRef(0);
  const errors = validateDraft(draft);
  const missing = Object.keys(errors).length > 0;
  const { location, incident, contact, vehicle, policy, photos } = draft;

  const send = async () => {
    if (state === 'sending' || missing) return; // never two requests in flight
    attempts.current += 1;
    if (attempts.current > 1) track('submit_retried', { attempt: attempts.current });
    if (!isOnline()) {
      driverActions.queue(); // sent automatically when coverage returns (see DriverApp)
      setState('idle');
      return;
    }
    setState('sending');
    try {
      const c = await driverActions.submit();
      navigate(`/driver/case/${c.id}`, { replace: true });
    } catch {
      track('submit_failed', { attempt: attempts.current });
      setState('failed');
    }
  };

  return (
    <div className="flex flex-1 flex-col">
      <Stepper current="review" />
      <PageHeading>Check and send</PageHeading>

      {lapsed && (
        <Notice tone="neutral" className="mb-4" title="Your policy has expired">
          Send the request anyway: Solana Mutual will tell you whether it’s covered or has a cost before sending the tow.
        </Notice>
      )}
      {missing && (
        <Notice tone="error" className="mb-4" title="Something is missing">
          <ul className="mt-1 list-disc pl-5">
            {errors.address && <li><Link to="/driver/request/location" className="underline">Add where you are</Link></li>}
            {(errors.type || errors.canContinue || errors.description || errors.phone) && (
              <li><Link to="/driver/request/details" className="underline">Complete what happened and your phone</Link></li>
            )}
          </ul>
        </Notice>
      )}

      <div>
        <Block title="Location" edit="/driver/request/location">
          <p>{location.address || <span className="text-ink-2">Not given</span>}</p>
          {location.reference && <p className="text-ink-2">{location.reference}</p>}
        </Block>
        <Block title="What happened" edit="/driver/request/details">
          <p>
            {incident.type ? INCIDENT_LABEL[incident.type] : 'Not given'}
            {incident.canContinue && ` · ${CAN_CONTINUE_LABEL[incident.canContinue]}`}
          </p>
          <p>{occupantsLabel(draft)}</p>
          {incident.description && <p className="text-ink-2">{incident.description}</p>}
        </Block>
        <Block title="Contact" edit="/driver/request/details">
          <p className="tabular">{contact.phone}</p>
        </Block>
        <Block title="Photos" edit="/driver/request/photos">
          {photos.length ? (
            <ul className="mt-1 flex flex-wrap gap-2">
              {photos.map((p) => (
                <li key={p.id}><PhotoThumb photo={p} className="size-16 rounded-[6px]" alt={`Photo: ${PHOTO_VIEW_LABEL[p.view]}`} /></li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-2">No photos. You can add them after sending.</p>
          )}
        </Block>
        <Block title="Car and policy">
          <p>{vehicle.make} {vehicle.model} · <span className="tabular">{vehicle.plate}</span></p>
          <p className="text-ink-2">{policy.insurer} · <span className="tabular">{policy.number}</span></p>
        </Block>
      </div>



      <ActionBar>
        {queued && (
          <Notice tone="info" live="polite" title="No connection. Your request is saved.">
            It will send itself as soon as your phone gets a signal back; you don’t need to do anything.
            If it’s urgent and you can call, dial <a className="font-semibold underline" href={`tel:${INSURER_PHONE.replace(/\s/g, '')}`}>{INSURER_PHONE}</a>.
          </Notice>
        )}
        {state === 'failed' && !queued && (
          <Notice tone="error" title="It wasn’t sent. Your details are still saved.">
            Try again. A duplicate request won’t be created.
          </Notice>
        )}
        {queued ? (
          <Button variant="secondary" size="lg" block disabled>
            <Spinner /> Waiting for signal…
          </Button>
        ) : (
          <Button variant="primary" size="lg" block icon={<IconSend />} loading={state === 'sending'} disabled={missing} onClick={send}>
            {state === 'sending' ? 'Sending…' : state === 'failed' ? 'Try sending again' : 'Send help request'}
          </Button>
        )}
      </ActionBar>
    </div>
  );
}
