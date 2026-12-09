import clsx from 'clsx';
import { coverageIncluded, coverageLines, fmtPolicyDate, policyActive } from '../domain/policy';
import type { Policy } from '../domain/types';
import { IconCheck, IconX } from './icons';

/** Validity + what the roadside assistance includes. Shared by the driver app and the console. */
export function CoverageSummary({ policy, compact = false, hideValidity = false }: { policy: Policy; compact?: boolean; hideValidity?: boolean }) {
  const active = policyActive(policy);
  const lines = coverageLines(policy.coverage);
  const included = coverageIncluded(policy.coverage);
  return (
    <div className={clsx(compact ? 'text-[14px]' : 'text-[15px]')}>
      <p hidden={hideValidity} className={clsx(active ? 'text-ink-2' : 'font-medium text-danger')}>
        {active ? `Valid until ${fmtPolicyDate(policy.validUntil)}` : `Expired on ${fmtPolicyDate(policy.validUntil)}`}
      </p>
      <ul className={clsx(!hideValidity && 'mt-2', 'flex flex-col gap-1.5')} aria-label="What your roadside cover includes">
        {lines.map((l, i) => (
          <li key={l} className={clsx('flex items-start gap-2', !included[i] && 'text-ink-2')}>
            {included[i]
              ? <IconCheck size={18} className="mt-0.5 shrink-0 text-[var(--color-success)]" aria-hidden="true" />
              : <IconX size={18} className="mt-0.5 shrink-0 text-ink-3" aria-hidden="true" />}
            <span>{l}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
