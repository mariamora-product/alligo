import clsx from 'clsx';
import { useRoute } from '../../lib/router';
import { CaseDetail } from './CaseDetail';
import { Inbox, useInboxFilters } from './Inbox';
import { useEffect } from 'react';
import { markSeen, useDriverActivity } from './activity';

/**
 * Manager console. Wide screens show the inbox as a narrow list next to the
 * case (choose → act → choose the next one). Narrower screens show one at a
 * time, with a back link, so no essential column is cut.
 */
export function ManagerApp() {
  const { segments } = useRoute();
  const selected = segments[1];
  const filters = useInboxFilters(); // kept here so filters survive opening a case
  useDriverActivity();
  useEffect(() => { if (selected) markSeen(selected); }, [selected]);

  return (
    <div className={clsx('mx-auto w-full max-w-[1440px] px-4 py-6 md:px-8', selected && '2xl:grid 2xl:grid-cols-[440px_minmax(0,1fr)] 2xl:gap-8')}>
      <div className={clsx(selected && 'hidden 2xl:block')}>
        <Inbox selectedId={selected} compact={!!selected} f={filters} />
      </div>
      {selected && (
        <div className="min-w-0">
          <CaseDetail id={selected} showBack />
        </div>
      )}
    </div>
  );
}
