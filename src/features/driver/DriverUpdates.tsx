import { useEffect, useRef, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import { MAX_MESSAGE } from '../../domain/machine';
import { canSendUpdate } from '../../domain/updates';
import { canEditPhotos } from '../../domain/machine';
import type { Case } from '../../domain/types';
import { track } from '../../lib/analytics';
import { fmtTime } from '../../lib/time';
import { repo } from '../../state/cases';
import { IconCamera, IconCheck, IconCheckCheck, IconChevronLeft, IconChevronRight, IconEdit, IconMessage, IconPhone, IconPin } from '../../ui/icons';
import { Button, Sheet, TextAction, TextArea } from '../../ui/primitives';
import { toast } from '../../ui/toast';

/**
 * «Add or correct something» after sending. Not an edit form: a short message
 * that reaches the manager, who decides what to change (tow, taxi, place).
 */

type Topic = (typeof TOPICS)[number]['key'];
/**
 * What can really change after sending: where the car is, and how to reach her. People and the problem were
 * answered in the form and don't change on the hard shoulder (a car that starts again is «I no longer need help»;
 * one that gets worse is 112). A mistake in them goes as «Something else».
 * Photos are hers to change, so that row opens the camera. The sheet is two short steps:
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
};

export function DriverUpdates({ c, canWrite }: { c: Case; canWrite: boolean }) {
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const updates = c.updates ?? [];
  const writable = canWrite && canSendUpdate(c) && c.status !== 'needs_information';
  useEffect(() => { if (open && topic) requestAnimationFrame(() => area.current?.focus()); }, [open, topic]);
  if (!writable && updates.length === 0) return null;

  const close = () => { setOpen(false); setTopic(null); setText(''); setError(undefined); };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (sending || !topic) return;
    if (text.trim().length < 3) return setError('Tell us what has changed.');
    setSending(true);
    const r = await repo.addUpdate(c.id, topic === 'Something else' ? text.trim() : `${topic}: ${text.trim()}`);
    setSending(false);
    if (!r.ok) return setError(r.error);
    track('driver_update_sent', { caseId: c.id });
    close();
    window.dispatchEvent(new Event('alligo:notice-sent'));
    toast('Sent. The agent will see it right away.');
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
            ? (c.status === 'en_route' ? <>Your tow is on its way, so the agent gets this <strong className="font-semibold text-ink">as urgent</strong>.</> : 'The agent updates your request. You don’t need to call.')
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
              <TextArea ref={area} label={PROMPT[topic]} rows={3} value={text} counter={MAX_MESSAGE}
                onChange={(e) => { setText(e.target.value); if (error) setError(undefined); }} error={error} />
            </form>
          )}
        </Sheet>
      )}
    </section>
  );
}


/** What she added after sending, with whether the agent has read it. Shown inside «What you sent». */
export function UpdatesList({ c }: { c: Case }) {
  const updates = c.updates ?? [];
  if (!updates.length) return null;
  return (
    <ul className="flex flex-col gap-3">
      {updates.map((u) => (
        <li key={u.id}>
          <p className="text-[15px]">{u.text}</p>
          {/* Ticks, as in messaging apps: one grey tick when sent, two navy ticks once the agent has read it. */}
          <p className={clsx('mt-0.5 flex items-center gap-1.5 text-[13px]', u.seenAt ? 'text-indigo' : 'text-ink-2')}>
            {u.seenAt ? <IconCheckCheck size={16} aria-hidden="true" /> : <IconCheck size={16} aria-hidden="true" />}
            <span className={u.seenAt ? 'font-medium' : undefined}>
              {u.seenAt ? `Read by the agent at ${fmtTime(u.seenAt)}${u.resolution ? ` · ${u.resolution.charAt(0).toLowerCase()}${u.resolution.slice(1)}` : ''}` : `Sent at ${fmtTime(u.at)} · not read yet`}
            </span>
          </p>
        </li>
      ))}
    </ul>
  );
}
