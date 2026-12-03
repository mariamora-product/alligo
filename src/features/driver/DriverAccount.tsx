import { DEMO_DRIVER } from '../../domain/seed';
import { INCIDENT_LABEL } from '../../domain/labels';
import { INSURER_PHONE, telHref } from '../../domain/providers';
import { Link } from '../../lib/router';
import { fmtDateTime } from '../../lib/time';
import { useCases } from '../../state/cases';
import { useDriver } from '../../state/driver';
import { IconChevronRight } from '../../ui/icons';
import { StatusTag } from '../../ui/primitives';
import { BackLink, PageHeading } from './layout';

/**
 * Behind the avatar: who she is for Solana Mutual and every request she has made, newest first.
 * A history someone uses once or twice a year belongs here, not on the home.
 */
export function DriverAccount() {
  const ids = useDriver((s) => s.myCaseIds);
  const cases = useCases();
  const mine = ids.map((id) => cases.find((c) => c.id === id)).filter((c) => !!c)
    .sort((a, b) => Date.parse(b.submittedAt ?? b.createdAt) - Date.parse(a.submittedAt ?? a.createdAt));
  const { contact, policy, vehicle, email } = DEMO_DRIVER;
  return (
    <>
      <BackLink to="/driver">Home</BackLink>
      <PageHeading>Your account</PageHeading>

      <section aria-labelledby="me-h" className="rounded-[var(--radius-ui)] border border-line bg-surface p-4">
        <h2 id="me-h" className="sr-only">Your details</h2>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-[16px]">
          <dt className="text-ink-2">Name</dt><dd className="font-medium">{contact.name}</dd>
          <dt className="text-ink-2">Phone</dt><dd className="tabular">{contact.phone}</dd>
          <dt className="text-ink-2">Email</dt><dd className="[overflow-wrap:anywhere]">{email}</dd>
          <dt className="text-ink-2">Car</dt><dd>{vehicle.make} {vehicle.model} · <span className="tabular">{vehicle.plate}</span></dd>
          <dt className="text-ink-2">Policy</dt><dd className="tabular">{policy.number}</dd>
        </dl>
        <p className="mt-3 text-[14px] text-ink-2">To change these, call Solana Mutual on{' '}
          <a href={telHref(INSURER_PHONE)} className="whitespace-nowrap font-semibold text-ink underline underline-offset-2">{INSURER_PHONE}</a> or use your customer area.</p>
      </section>

      <section aria-labelledby="hist-h" className="mt-8">
        <h2 id="hist-h" className="mb-2 text-[18px] font-bold">Your requests</h2>
        {mine.length === 0 ? (
          <p className="text-[16px] text-ink-2">You haven’t asked for help yet.</p>
        ) : (
          <ul className="divide-y divide-line rounded-[var(--radius-ui)] border border-line bg-surface">
            {mine.map((c) => (
              <li key={c.id}>
                <Link to={`/driver/case/${c.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-hover active:bg-pressed">
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2"><span className="font-semibold tabular">{c.id}</span><StatusTag status={c.status} audience="driver" /></span>
                    <span className="mt-0.5 block text-[14px] text-ink-2">{c.incident.type && INCIDENT_LABEL[c.incident.type]} · {fmtDateTime(c.submittedAt ?? c.createdAt)}</span>
                  </span>
                  <IconChevronRight size={20} className="shrink-0 text-ink-2" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
