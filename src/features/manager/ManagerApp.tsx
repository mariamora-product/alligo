import clsx from 'clsx';
import { useEffect, useState } from 'react';
import { useRoute } from '../../lib/router';
import { CaseDetail } from './CaseDetail';
import { Inbox, useInboxFilters } from './Inbox';
import { markSeen, useDriverActivity } from './activity';

/**
 * Manager console.
 * No case open: the full inbox.
 * Case open, ≥1280 px: three panes, each scrolling on its own —
 *   queue (choose) · case (act) · context rail (contact, assistance, timeline).
 * 1024–1279 px: the queue folds away behind a button so the case keeps its width.
 * <1024 px: one thing at a time, with a back link.
 */
export function ManagerApp() {
  const { segments } = useRoute();
  const selected = segments[1];
  const filters = useInboxFilters(); // kept here so filters survive opening a case
  const [queueOpen, setQueueOpen] = useState(false); // only matters between 1024 and 1279 px
  useDriverActivity();
  useEffect(() => { if (selected) markSeen(selected); }, [selected]);
  useEffect(() => { setQueueOpen(false); }, [selected]);

  if (!selected) {
    return (
      <div className="mx-auto w-full max-w-[1440px] px-4 py-6 md:px-8">
        <Inbox compact={false} f={filters} />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 lg:overflow-hidden">
      <aside aria-label="Request queue"
        className={clsx(
          'min-h-0 w-[340px] shrink-0 flex-col overflow-y-auto border-r border-line bg-canvas px-4 py-5 scrollbar-thin',
          'hidden xl:flex', queueOpen && 'max-xl:lg:flex',
        )}>
        <Inbox selectedId={selected} compact f={filters} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <CaseDetail id={selected} queueOpen={queueOpen} onToggleQueue={() => setQueueOpen((o) => !o)} />
      </div>
    </div>
  );
}
