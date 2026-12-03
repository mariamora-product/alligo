import { useEffect, useRef, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import { MAX_MESSAGE } from '../../domain/machine';
import { canSendUpdate } from '../../domain/updates';
import { canEditPhotos } from '../../domain/machine';
import type { Case } from '../../domain/types';
import { track } from '../../lib/analytics';
import { repo } from '../../state/cases';
import { IconCamera, IconCheck, IconChevronLeft, IconChevronDown, IconChevronRight, IconEdit, IconImageOff, IconMessage, IconPhone, IconPin } from '../../ui/icons';
import { PhotoThumb } from '../../ui/PhotoThumb';
import { PHOTO_VIEW_LABEL, helpNoun } from '../../domain/labels';
import { Button, Counter, Sheet, TextAction, TextArea } from '../../ui/primitives';
import { toast } from '../../ui/toast';
import { MessageThread, threadFor } from '../../ui/MessageThread';

/**
 * «Add or correct something» after sending. Not an edit form: a short message
 * that reaches the manager, who decides what to change (tow, taxi, place).
 */

const PHOTO_TOPIC = 'A photo was sent by mistake';
type Topic = (typeof TOPICS)[number]['key'] | typeof PHOTO_TOPIC;
/**
 * What can really change after sending: where the car is, and how to reach her. People and the problem were
 * answered in the form and don't change on the hard shoulder (a car that starts again is «I no longer need help»;
 * one that gets worse is 112). A mistake in them goes as «Something else».
 * She can add photos (that row opens the camera), but not delete one once sent: «A photo was sent by mistake»
 * tells the agent which, and the agent removes it. The sheet is two short steps:
 * pick what changed, then say how. The topic travels with the message, so the agent reads «Location: …».
 */
const TOPICS = [
  { key: 'Location', hint: 'You’ve moved, or the address is wrong', Icon: IconPin },
  { key: 'Phone', hint: 'Your battery is low, or call another number', Icon: IconPhone },
  { key: 'Something else', hint: 'Anything the agent should know, or something that was wrong', Icon: IconMessage },
] as const;
const PROMPT: Record<Topic, string> = {
  Location: 'Where is the car now?',
  Phone: 'Which number should we call?',
  'Something else': 'What should the agent know?',
  'A photo was sent by mistake': 'Anything to add? (optional)',
};

export function DriverUpdates({ c, canWrite }: { c: Case; canWrite: boolean }) {
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);
  const [photoId, setPhotoId] = useState<string>();
  const area = useRef<HTMLTextAreaElement>(null);
  const writable = canWrite && canSendUpdate(c) && c.status !== 'needs_information';
  useEffect(() => { if (open && topic && topic !== PHOTO_TOPIC) requestAnimationFrame(() => area.current?.focus()); }, [open, topic]);
  // Her own photos, while they can still change: the ones she could have sent by mistake.
  const ownPhotos = canEditPhotos(c) ? c.photos.filter((p) => p.addedBy !== 'gestor') : [];
  const thread = threadFor(c, 'driver');
  if (!writable && thread.length === 0) return null;

  const close = () => { setOpen(false); setTopic(null); setText(''); setError(undefined); setPhotoId(undefined); };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (sending || !topic) return;
    let message: string;
    if (topic === PHOTO_TOPIC) {
      const p = ownPhotos.find((x) => x.id === photoId);
      if (!p) return setError('Choose the photo.');
      message = `Photo sent by mistake: ${PHOTO_VIEW_LABEL[p.view]}${text.trim() ? ` · ${text.trim()}` : ''}`;
    } else {
      if (text.trim().length < 3) return setError('Tell us what has changed.');
      message = topic === 'Something else' ? text.trim() : `${topic}: ${text.trim()}`;
    }
    setSending(true);
    const r = await repo.addUpdate(c.id, message, topic === PHOTO_TOPIC ? photoId : undefined);
    setSending(false);
    if (!r.ok) return setError(r.error);
    track('driver_update_sent', { caseId: c.id });
    close();
    toast('Sent. The agent will see it right away.');
    window.dispatchEvent(new Event('alligo:notice-sent'));
  };

  return (
    <section className="mt-5">
      {writable && (
        <Button variant="secondary" block icon={<IconEdit size={18} />} onClick={() => setOpen(true)}>
          Add or correct something
        </Button>
      )}
      {writable && (
        <Sheet open={open} onClose={close} title={topic ?? 'What has changed?'}
          description={!topic
            ? (c.status === 'en_route' ? <>Your {helpNoun(c)} is on its way, so the agent gets this <strong className="font-semibold text-ink">as urgent</strong>.</> : 'The agent updates your request. You don’t need to call.')
            : undefined}
          footer={topic ? <Button type="submit" form="upd-form" variant="primary" block loading={sending}>{sending ? 'Sending…' : 'Send to the agent'}</Button> : undefined}>
          {!topic ? (
            <ul className="-mx-2 mb-3 flex flex-col">
              {TOPICS.map(({ key, hint, Icon }) => (
                <li key={key}>
                  <button type="button" onClick={() => { setTopic(key); setError(undefined); }}
                    className="flex min-h-14 w-full items-center gap-3 rounded-[var(--radius-ui)] px-2 py-2 text-left hover:bg-hover active:bg-pressed">
                    <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-soft text-ink"><Icon size={18} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16px] font-medium">{key}</span>
                      <span className="block text-[13px] text-ink-2">{hint}</span>
                    </span>
                    <IconChevronRight size={18} className="shrink-0 text-ink-2" />
                  </button>
                </li>
              ))}
              {/* A photo sent by mistake: she can't delete it herself once sent (it may be part of the claim); she tells
                  the agent which one, and the agent removes it if it isn't needed. */}
              {ownPhotos.length > 0 && (
                <li>
                  <button type="button" onClick={() => { setTopic(PHOTO_TOPIC); setError(undefined); setPhotoId(ownPhotos.length === 1 ? ownPhotos[0].id : undefined); }}
                    className="flex min-h-14 w-full items-center gap-3 rounded-[var(--radius-ui)] px-2 py-2 text-left hover:bg-hover active:bg-pressed">
                    <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-soft text-ink"><IconImageOff size={18} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16px] font-medium">{PHOTO_TOPIC}</span>
                      <span className="block text-[13px] text-ink-2">The agent removes it if it isn’t needed</span>
                    </span>
                    <IconChevronRight size={18} className="shrink-0 text-ink-2" />
                  </button>
                </li>
              )}
              {/* Photos she changes herself: this goes straight to the camera instead of a message. */}
              {canEditPhotos(c) && (
                <li>
                  <button type="button" onClick={() => { close(); window.dispatchEvent(new Event('alligo:add-photo')); }}
                    className="flex min-h-14 w-full items-center gap-3 rounded-[var(--radius-ui)] px-2 py-2 text-left hover:bg-hover active:bg-pressed">
                    <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-soft text-ink"><IconCamera size={18} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16px] font-medium">Add a photo</span>
                      <span className="block text-[13px] text-ink-2">Opens your camera or photos</span>
                    </span>
                    <IconChevronRight size={18} className="shrink-0 text-ink-2" />
                  </button>
                </li>
              )}
            </ul>
          ) : (
            <form id="upd-form" onSubmit={send} noValidate>
              <TextAction icon={<IconChevronLeft size={18} />} className="-ml-1 -mt-2 mb-1" onClick={() => { setTopic(null); setText(''); setError(undefined); }}>Back</TextAction>
              {topic === PHOTO_TOPIC && (
                <fieldset className="mb-4">
                  <legend className="mb-2 text-[15px] font-semibold">Which photo?</legend>
                  <div className="flex flex-wrap gap-3">
                    {ownPhotos.map((p) => (
                      <label key={p.id} className={clsx('relative cursor-pointer rounded-[8px] p-0.5 ring-2', photoId === p.id ? 'ring-indigo' : 'ring-transparent')}>
                        <input type="radio" name="wrong-photo" value={p.id} checked={photoId === p.id} className="sr-only"
                          onChange={() => { setPhotoId(p.id); setError(undefined); }} />
                        <PhotoThumb photo={p} className="size-20 rounded-[6px]" alt="" />
                        <span className="mt-1 block text-center text-[13px]">{PHOTO_VIEW_LABEL[p.view]}</span>
                        {photoId === p.id && <span aria-hidden="true" className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-indigo text-white"><IconCheck size={14} /></span>}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              <TextArea ref={area} label={PROMPT[topic]} rows={topic === PHOTO_TOPIC ? 2 : 3} value={text} counter={MAX_MESSAGE}
                onChange={(e) => { setText(e.target.value); if (error) setError(undefined); }} error={error} />
            </form>
          )}
        </Sheet>
      )}
      {/* The conversation with the agent, right under the way to add to it: questions, answers and her notices. */}
      {thread.length > 0 && <MessagesCard c={c} className={writable ? 'mt-3' : undefined} />}
    </section>
  );
}

/**
 * Collapsed by default, like «What you sent»: the thread can grow, and on the road the latest message is what
 * matters. The summary shows that one; it opens by itself right after she sends something, so she sees it land.
 */
function MessagesCard({ c, className }: { c: Case; className?: string }) {
  const thread = threadFor(c, 'driver');
  // Her first message creates this card, after the «sent» event has gone: open it if her last one is fresh.
  const [open, setOpen] = useState(() => {
    const last = thread[thread.length - 1];
    return last?.author === 'conductor' && Date.now() - Date.parse(last.at) < 15_000;
  });
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener('alligo:notice-sent', on);
    return () => window.removeEventListener('alligo:notice-sent', on);
  }, []);
  const last = thread[thread.length - 1];
  const who = last.author === 'conductor' ? 'You' : 'Agent';
  // The red counter means «unread», as in the console: agent messages she hasn't seen. Her own never count, and
  // anything before her last message, or before she last opened the card, has been seen.
  const seenKey = `alligo-driver-seen-${c.id}`;
  const [seenAt, setSeenAt] = useState(() => { try { return Number(localStorage.getItem(seenKey)) || 0; } catch { return 0; } });
  const ownLast = Math.max(0, ...thread.filter((m) => m.author === 'conductor').map((m) => Date.parse(m.at)));
  const unread = thread.filter((m) => m.author !== 'conductor' && Date.parse(m.at) > Math.max(seenAt, ownLast)).length;
  useEffect(() => {
    if (!open || unread === 0) return;
    const now = Date.now();
    setSeenAt(now);
    try { localStorage.setItem(seenKey, String(now)); } catch { /* private mode: it counts again next visit */ }
  }, [open, unread, seenKey]);
  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className={clsx('group rounded-[var(--radius-ui)] border border-line bg-surface', className)}>
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-[var(--radius-ui)] px-4 py-3 hover:bg-hover [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          {/* No icon tile: the avatars inside say who writes. Unread ones as a red counter, as in messaging apps. */}
          <span className="flex items-center gap-2 text-[17px] font-bold">
            Messages
            {unread > 0 && <Counter n={unread} label={unread === 1 ? 'unread message' : 'unread messages'} className="h-6 min-w-6 text-[13px]" />}
          </span>
          <span className="block truncate text-[14px] text-ink-2">{who}: {last.text}</span>
        </span>
        <IconChevronDown size={20} aria-hidden="true" className="shrink-0 text-ink-2 transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-line px-4 pb-4 pt-3">
        <p className="text-[14px] text-ink-2">With your Solana Mutual agent</p>
        <MessageThread c={c} audience="driver" className="mt-3" />
      </div>
    </details>
  );
}
