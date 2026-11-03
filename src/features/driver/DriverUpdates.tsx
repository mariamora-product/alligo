import { useRef, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import { MAX_MESSAGE } from '../../domain/machine';
import { canSendUpdate, QUICK_UPDATES } from '../../domain/updates';
import type { Case } from '../../domain/types';
import { track } from '../../lib/analytics';
import { fmtTime } from '../../lib/time';
import { repo } from '../../state/cases';
import { IconCheck, IconClock, IconEdit } from '../../ui/icons';
import { Button, TextArea } from '../../ui/primitives';
import { toast } from '../../ui/toast';

/**
 * «Add or correct something» after sending. Not an edit form: a short message
 * that reaches the manager, who decides what to change (tow, taxi, place).
 */
export function DriverUpdates({ c, canWrite }: { c: Case; canWrite: boolean }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const updates = c.updates ?? [];
  const writable = canWrite && canSendUpdate(c) && c.status !== 'needs_information';
  if (!writable && updates.length === 0) return null;

  const pick = (q: string) => {
    setText(q === text ? '' : `${q}: `);
    setError(undefined);
    requestAnimationFrame(() => { area.current?.focus(); area.current?.setSelectionRange(area.current.value.length, area.current.value.length); });
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (sending) return;
    if (text.trim().replace(/:$/, '').length < 3) return setError('Cuéntanos qué ha cambiado.');
    setSending(true);
    const r = await repo.addUpdate(c.id, text);
    setSending(false);
    if (!r.ok) return setError(r.error);
    track('driver_update_sent', { caseId: c.id });
    setText('');
    setOpen(false);
    toast('Aviso enviado. El gestor lo verá enseguida.');
  };

  return (
    <section aria-labelledby="upd-h" className="mt-5">
      {updates.length > 0 && (
        <>
          <h2 id="upd-h" className="mb-2 text-[18px] font-bold">Tus avisos</h2>
          <ul className="mb-3 flex flex-col gap-2">
            {updates.map((u) => (
              <li key={u.id} className="rounded-[var(--radius-ui)] border border-line bg-surface px-4 py-3">
                <p className="text-[15px]">{u.text}</p>
                <p className={clsx('mt-1 flex items-center gap-1.5 text-[13px]', u.seenAt ? 'text-st-done-fg' : 'text-ink-2')}>
                  {u.seenAt ? <IconCheck size={14} /> : <IconClock size={14} />}
                  {u.seenAt ? `Visto por el gestor a las ${fmtTime(u.seenAt)}${u.resolution ? ` · ${u.resolution.charAt(0).toLowerCase()}${u.resolution.slice(1)}` : ''}` : `Enviado a las ${fmtTime(u.at)} · pendiente de leer`}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
      {writable && !open && (
        <Button variant="secondary" block icon={<IconEdit size={18} />} onClick={() => { setOpen(true); requestAnimationFrame(() => area.current?.focus()); }}>
          {updates.length ? 'Añadir otro aviso' : 'Añadir o corregir algo'}
        </Button>
      )}
      {writable && open && (
        <form onSubmit={send} noValidate className="rounded-[var(--radius-ui)] border border-line-strong bg-surface p-4">
          {updates.length === 0 && <h2 id="upd-h" className="text-[17px] font-semibold">¿Ha cambiado algo?</h2>}
          <p className="mt-0.5 text-[14px] text-ink-2">
            Se lo contamos al gestor, que ajusta lo que haga falta.{c.status === 'en_route' && ' La grúa ya va de camino: le llegará como urgente.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Avisos rápidos">
            {QUICK_UPDATES.map((q) => (
              <button key={q} type="button" onClick={() => pick(q)} aria-pressed={text.startsWith(q)}
                className={clsx('min-h-10 rounded-full border px-3.5 text-[14px] font-medium',
                  text.startsWith(q) ? 'border-indigo bg-indigo text-white' : 'border-line-strong bg-surface hover:bg-soft')}>
                {q}
              </button>
            ))}
          </div>
          <TextArea ref={area} className="mt-3" label="Tu aviso" rows={3} value={text} counter={MAX_MESSAGE}
            onChange={(e) => { setText(e.target.value); if (error) setError(undefined); }} error={error} />
          <div className="mt-3 flex gap-2">
            <Button type="submit" variant="primary" className="flex-1" loading={sending}>{sending ? 'Enviando…' : 'Enviar aviso'}</Button>
            <Button type="button" variant="secondary" onClick={() => { setOpen(false); setText(''); setError(undefined); }}>Cancelar</Button>
          </div>
        </form>
      )}
    </section>
  );
}
