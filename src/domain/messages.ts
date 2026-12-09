import type { Case, Role } from './types';

/**
 * One conversation thread per case, shared by both apps.
 *
 * It is derived, not stored: questions and answers already live in `clarifications`, the driver's notices in
 * `updates`. The thread only puts them in one order with an author and a time, so nothing can drift between
 * the "Next step", the rail and the driver's tracking. Structured, not free chat: every message is a question,
 * an answer or a notice, and each one leads to an action (answer it, read it, change the case).
 */
export type MessageKind = 'question' | 'answer' | 'notice';

export interface ThreadMessage {
  id: string;
  kind: MessageKind;
  author: Exclude<Role, 'sistema'>;
  at: string;
  text: string;
  /** Question: waiting for the driver. Notice: not read by the agent yet. */
  pending: boolean;
  /** Notice sent while the tow was on its way. */
  urgent?: boolean;
  /** The driver's messages: when the agent read it (answers: opened the case; notices: marked as read). */
  seenAt?: string;
  resolution?: string;
}

/** Oldest first, as people read a conversation. */
export function messageThread(c: Case): ThreadMessage[] {
  const out: ThreadMessage[] = [];
  for (const q of c.clarifications) {
    out.push({ id: `${q.id}-q`, kind: 'question', author: 'gestor', at: q.requestedAt, text: q.message, pending: !q.answer });
    if (q.answer && q.answeredAt) out.push({ id: `${q.id}-a`, kind: 'answer', author: 'conductor', at: q.answeredAt, text: q.answer, pending: false, seenAt: q.answerSeenAt });
  }
  for (const u of c.updates ?? []) {
    out.push({ id: u.id, kind: 'notice', author: 'conductor', at: u.at, text: u.text, pending: !u.seenAt, urgent: u.urgent, seenAt: u.seenAt, resolution: u.resolution });
  }
  return out.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/** What still needs someone: questions the driver hasn't answered, notices the agent hasn't read. */
export const pendingMessages = (c: Case, author?: ThreadMessage['author']) =>
  messageThread(c).filter((m) => m.pending && (!author || m.author === author));

/** Answers the agent hasn't seen yet. Opening the case reads them, as opening a chat does. */
export const unseenAnswers = (c: Case) => c.clarifications.filter((q) => q.answeredAt && !q.answerSeenAt);

export function markAnswersSeen(c: Case, at = new Date()): Case {
  if (!unseenAnswers(c).length) return c;
  const iso = at.toISOString();
  return { ...c, clarifications: c.clarifications.map((q) => (q.answeredAt && !q.answerSeenAt ? { ...q, answerSeenAt: iso } : q)) };
}
