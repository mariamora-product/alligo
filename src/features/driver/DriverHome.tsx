import { useState } from 'react';
import clsx from 'clsx';
import type { Case } from '../../domain/types';
import { FINAL_STATUSES } from '../../domain/machine';
import { useDriverPolicy } from '../../state/demo';
import { INSURER_PHONE, telHref } from '../../domain/providers';
import { DEMO_DRIVER } from '../../domain/seed';
import { STATUS_COPY } from '../../domain/labels';
import { navigate, Link } from '../../lib/router';
import { fmtAge } from '../../lib/time';
import { useNow } from '../../lib/useNow';
import { useCases } from '../../state/cases';
import { useDriver } from '../../state/driver';
import { IconCar, IconChevronRight, IconPhone } from '../../ui/icons';
import { Button, LinkButton, Notice, Sheet } from '../../ui/primitives';
import { ActionBar, PageHeading } from './layout';
import { CoverageSummary } from '../../ui/Coverage';
import { policyActive } from '../../domain/policy';
import { InsurerLine } from './CaseTracking';

export function DriverHome() {
  const now = useNow();
  const myIds = useDriver((s) => s.myCaseIds);
  const draft = useDriver((s) => s.draft);
  const cases = useCases();
  const mine = myIds.map((id) => cases.find((c) => c.id === id)).filter((c) => !!c);
  const sentAt = (c: { submittedAt?: string; createdAt: string }) => Date.parse(c.submittedAt ?? c.createdAt);
  // One request at a time (no «Ask for help» while one is open), so the home shows one card: the newest open one.
  // Only test scenarios can leave a second open request on this device; it stays reachable from the account.
  const open = mine.filter((c) => !FINAL_STATUSES.includes(c.status)).sort((a, b) => sentAt(b) - sentAt(a));
  const active = open[0];
  // History lives in the account (the avatar in the header): nobody breaks down often enough for it to earn space here.
  const draftStarted = !!(draft.location.address || draft.incident.description || draft.incident.type || draft.photos.length);
  const { vehicle } = DEMO_DRIVER;
  const policy = useDriverPolicy(DEMO_DRIVER.policy);
  const lapsed = !policyActive(policy);
  const [coverOpen, setCoverOpen] = useState(false);

  return (
    <>
      <PageHeading eyebrow="Hi, María">How can we help?</PageHeading>

      {/* A lapsed policy never blocks asking for help: the insurer decides cover, often with a cost. */}
      {lapsed && (
        <Notice tone="error" className="mb-4" title={`Your policy expired on ${policy.validUntil.split('-').reverse().join('/')}`}
          action={<LinkButton href={telHref(INSURER_PHONE)} variant="secondary" icon={<IconPhone size={20} />}>Call Solana Mutual</LinkButton>}>
          You can still ask for help: Solana Mutual will tell you whether it’s covered or has a cost. To renew it, call or go to your customer area.
        </Notice>
      )}

      {active && <ActiveRequest c={active} now={now} />}

      <section aria-labelledby="veh" className="rounded-[var(--radius-ui)] border border-line bg-surface p-4">
        <h2 id="veh" className="flex items-center gap-2 text-[18px] font-bold"><IconCar /> Your car</h2>
        <div className="mt-2 flex items-center gap-4">
          {vehicle.photo && (
            <img src={`./${vehicle.photo}`} alt={`${vehicle.make} ${vehicle.model} ${vehicle.color.toLowerCase()}`}
              className="aspect-[3/2] w-[112px] shrink-0 object-contain" />
          )}
          <dl className="min-w-0 text-[16px]">
            <dt className="sr-only">Car</dt><dd className="font-semibold">{vehicle.make} {vehicle.model}</dd>
            <dt className="sr-only">Colour and year</dt><dd className="text-ink-2">{vehicle.color} · {vehicle.year}</dd>
            <dt className="sr-only">Plate</dt><dd className="tabular">{vehicle.plate}</dd>
            <dt className="sr-only">Policy</dt><dd className="whitespace-nowrap text-[15px] text-ink-2">Policy <span className="whitespace-nowrap tabular">{policy.number}</span></dd>
          </dl>
        </div>
        {/* The cover opens as a bottom sheet: it is reference, read once, and shouldn't push the page down.
            A list row across the whole card: a straight divider above, the card's own corners below, pressed on tap. */}
        <button type="button" onClick={() => setCoverOpen(true)}
          className="-mx-4 -mb-4 mt-4 flex min-h-14 w-[calc(100%+32px)] items-center justify-between gap-3 rounded-b-[var(--radius-ui)] border-t border-line px-4 py-3 text-left hover:bg-hover active:bg-pressed">
          <span>
            <span className="block text-[16px] font-semibold">Your roadside cover</span>
            <span className="block text-[14px] text-ink-2">{policyActive(policy) ? `Valid until ${policy.validUntil.split('-').reverse().join('/')}` : 'Policy expired'}</span>
          </span>
          <IconChevronRight size={20} className="shrink-0" />
        </button>
        <Sheet open={coverOpen} onClose={() => setCoverOpen(false)} title="Your roadside cover"
          description={policyActive(policy) ? `Policy ${policy.number} · valid until ${policy.validUntil.split('-').reverse().join('/')}` : `Policy ${policy.number} · expired`}>
          <CoverageSummary policy={policy} hideValidity />
          <p className="mb-5 mt-3 text-[14px] text-ink-2">Payments, renewal and the rest of your policy are in your Solana Mutual customer area.</p>
        </Sheet>
      </section>
      {!lapsed && <div className="mt-4 text-center"><InsurerLine /></div>}


      {/* Sticky at the bottom, like «Continue» in the rest of the flow: always within thumb reach.
          One request at a time: while one is in progress, its card at the top is the action. */}
      {!active && (
        <ActionBar>
          {draftStarted ? (
            <>
              <Button variant="primary" size="lg" block onClick={() => navigate('/driver/request/location')}>
                Continue my request
              </Button>
              <p className="text-center text-[14px] text-ink-2">Your details are still saved on this device.</p>
            </>
          ) : (
            <Button variant="primary" size="lg" block onClick={() => navigate('/driver/check')}>
              I need help
            </Button>
          )}
        </ActionBar>
      )}
    </>
  );
}

/** Where each open status sits in the six steps the driver sees in tracking (the sixth is «Completed»). */
const STEP: Partial<Record<Case['status'], number>> = { submitted: 1, reviewing: 2, needs_information: 2, assigned: 3, en_route: 4, on_scene: 5 };

/**
 * The one thing on the home that is happening now, so it is the one dark surface: navy like the header, white
 * text, and a four-segment progress line in the brand coral. No heavy border; the fill does the highlighting.
 */
function ActiveRequest({ c, now }: { c: Case; now: number }) {
  const step = STEP[c.status] ?? 1;
  const asks = c.status === 'needs_information';
  return (
    <Link to={`/driver/case/${c.id}`} aria-label={`Request ${c.id}: ${STATUS_COPY[c.status].driver}. See tracking`}
      className="on-dark group mb-4 flex items-center gap-4 rounded-[12px] bg-indigo p-5 text-white shadow-[0_8px_24px_-12px_rgba(34,39,73,0.55)] transition-colors hover:bg-indigo-hover active:bg-[#1b1f3b]">
      <span className="min-w-0 flex-1">
        {/* The reference first and easy to read out: it is what the insurer asks for on the phone. */}
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-white/75">
          Your request
          <span className="rounded-[4px] bg-white/12 px-1.5 py-0.5 text-[15px] font-semibold tracking-[0.04em] text-white tabular">{c.id}</span>
        </span>
        <span className="mt-2 block text-[20px] font-semibold leading-tight">{STATUS_COPY[c.status].driver}</span>
        <span aria-hidden="true" className="mt-4 grid grid-cols-6 gap-1.5">
          {[1, 2, 3, 4, 5, 6].map((i) => <span key={i} className={clsx('h-1 rounded-full', i <= step ? 'bg-coral' : 'bg-white/20')} />)}
        </span>
        <span className={clsx('mt-2.5 block text-[15px]', asks ? 'font-semibold' : 'text-white/75')}>
          {asks ? 'Solana Mutual needs a reply from you' : <>Step {step} of 6 · sent {fmtAge(c.submittedAt ?? c.createdAt, now)}</>}
        </span>
      </span>
      <IconChevronRight aria-hidden="true" className="shrink-0 text-white/80 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
