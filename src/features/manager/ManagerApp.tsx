import clsx from 'clsx';
import { useEffect, useState } from 'react';
import { navigate, useRoute } from '../../lib/router';
import { queueById } from '../../domain/queues';
import { CaseDetail } from './CaseDetail';
import { Inbox, useInboxFilters, useInboxRows } from './Inbox';
import { markSeen, useDriverActivity } from './activity';

/**
 * Manager console.
 * No case open: the full inbox.
 * Case open, ≥1280 px: three panes, each scrolling on its own —
 *   queue (choose) · case (act) · context rail (contact, assistance, timeline).
 * 1024–1279 px: the queue folds away behind a button so the case keeps its width.
 * <1024 px: one thing at a time, with a back link.
 * J / K move to the next / previous case of the current list, as in Jira.
 */
export function ManagerApp() {
  const { segments } = useRoute();
  const selected = segments[1];
  const filters = useInboxFilters(); // kept here so filters survive opening a case
  const [queueOpen, setQueueOpen] = useState(false); // only matters between 1024 and 1279 px
  useDriverActivity();
  useEffect(() => { if (selected) markSeen(selected); }, [selected]);
  useEffect(() => { setQueueOpen(false); }, [selected]);
  const { rows } = useInboxRows(filters);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k !== 'j' && k !== 'k') return;
      // Never while typing, or with a dialog or sheet open.
      const t = e.target as HTMLElement | null;
      if (t?.closest('input, textarea, select, [contenteditable="true"]') || document.querySelector('[role="dialog"]')) return;
      if (!rows.length) return;
      const i = rows.findIndex((c) => c.id === selected);
      const next = i < 0 ? 0 : Math.min(rows.length - 1, Math.max(0, i + (k === 'j' ? 1 : -1)));
      if (rows[next].id !== selected) { e.preventDefault(); navigate(`/console/${rows[next].id}`); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [rows, selected]);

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
        <CaseDetail id={selected} queueLabel={queueById(filters.queue).label} queueOpen={queueOpen} onToggleQueue={() => setQueueOpen((o) => !o)} />
      </div>
    </div>
  );
}
