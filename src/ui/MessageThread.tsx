import clsx from 'clsx';
import { messageThread, type ThreadMessage } from '../domain/messages';
import type { Case } from '../domain/types';
import { fmtTime } from '../lib/time';
import { IconCar, IconCheck, IconCheckCheck, IconHeadset } from './icons';
import { AttentionIndicator } from './primitives';

/**
 * The one thread between driver and agent, read the same way on both sides: an avatar (same icons as the
 * timeline), who wrote it, what kind of message it is and when, then the words and their state.
 * Kinds are words, never colours alone: Question, Answer, Notice, Urgent notice.
 */
type Audience = 'driver' | 'manager';

const KIND: Record<ThreadMessage['kind'], string> = { question: 'Question', answer: 'Answer', notice: 'Notice' };

/** The driver's open question is shown once, where she answers it; her thread holds everything else. */
export const threadFor = (c: Case, audience: Audience) =>
  messageThread(c).filter((m) => !(audience === 'driver' && m.kind === 'question' && m.pending));

export function MessageThread({ c, audience, className }: { c: Case; audience: Audience; className?: string }) {
  const thread = threadFor(c, audience);
  const name = c.contact.name.split(' ')[0];
  if (!thread.length) return null;
  const author = (m: ThreadMessage) =>
    audience === 'driver' ? (m.author === 'conductor' ? 'You' : 'Solana Mutual agent') : m.author === 'conductor' ? name : 'Agent';

  return (
    <ol className={clsx('flex flex-col gap-4', className)}>
      {thread.map((m) => (
        <li key={m.id} className="flex gap-3">
          <Avatar author={m.author} />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-1.5 text-[13px] text-ink-2">
              <span className="font-semibold text-ink">{author(m)}</span>
              <span aria-hidden="true">·</span>
              {/* An unread urgent notice keeps its alert colour for the agent; once read, it reads like any other. */}
              {m.urgent && m.pending && audience === 'manager'
                ? <AttentionIndicator kind="urgent" className="text-[13px]">Urgent notice</AttentionIndicator>
                : <span>{m.urgent ? 'Urgent notice' : KIND[m.kind]}</span>}
              <span aria-hidden="true">·</span>
              <time dateTime={m.at} className="tabular">{fmtTime(m.at)}</time>
              {audience === 'driver' && m.author === 'conductor' && <Ticks m={m} />}
            </p>
            <p className="mt-0.5 text-[15px] leading-6 [overflow-wrap:anywhere]">{m.text}</p>
            <State m={m} audience={audience} name={name} />
          </div>
        </li>
      ))}
    </ol>
  );
}

function State({ m, audience, name }: { m: ThreadMessage; audience: Audience; name: string }) {
  if (m.kind === 'question' && m.pending) {
    return <p className="mt-0.5 text-[13px] font-medium text-ink">{audience === 'driver' ? 'Waiting for your answer' : `Waiting for ${name}’s answer`}</p>;
  }
  if (m.kind !== 'notice') return null;
  const resolution = m.resolution ? ` · ${m.resolution.charAt(0).toLowerCase()}${m.resolution.slice(1)}` : '';
  if (audience === 'manager') {
    return m.seenAt
      ? <p className="mt-0.5 text-[13px] text-ink-2">Read at {fmtTime(m.seenAt)}{resolution}</p>
      : <p className="mt-0.5 text-[13px] font-semibold text-ink">Not read yet</p>;
  }
  // The ticks next to the time say sent or read; below, only what the agent changed because of it.
  return m.resolution ? <p className="mt-0.5 text-[13px] text-ink-2">{m.resolution}</p> : null;
}

/**
 * As in WhatsApp: one grey tick when sent, two blue ticks once the agent has read it (opened the case after an
 * answer, or marked a notice as read). The words are there for screen readers and as a tooltip.
 */
function Ticks({ m }: { m: ThreadMessage }) {
  const label = m.seenAt ? `Read by the agent at ${fmtTime(m.seenAt)}` : 'Sent, not read yet';
  return (
    <span title={label} className={clsx('inline-flex items-center', m.seenAt ? 'text-read' : 'text-ink-2')}>
      {m.seenAt ? <IconCheckCheck size={17} strokeWidth={2.25} aria-hidden="true" /> : <IconCheck size={17} strokeWidth={2.25} aria-hidden="true" />}
      <span className="sr-only">{label}</span>
    </span>
  );
}

function Avatar({ author }: { author: ThreadMessage['author'] }) {
  return (
    <span aria-hidden="true" className={clsx('flex size-7 shrink-0 items-center justify-center rounded-full',
      author === 'gestor' ? 'bg-indigo text-white' : 'bg-indigo-soft text-indigo')}>
      {author === 'gestor' ? <IconHeadset size={15} /> : <IconCar size={15} />}
    </span>
  );
}
