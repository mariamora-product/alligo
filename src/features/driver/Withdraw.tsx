import { useState } from 'react';
import clsx from 'clsx';
import type { Case } from '../../domain/types';
import { track } from '../../lib/analytics';
import { repo } from '../../state/cases';
import { Button, Dialog, TextField } from '../../ui/primitives';

const REASONS = ['El coche ya arranca', 'Me han venido a buscar', 'Lo he solucionado de otra forma'] as const;

/** «I no longer need help»: a quiet link, a confirmation and a one-tap reason. The tow is stood down by the manager. */
export function Withdraw({ c }: { c: Case }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [other, setOther] = useState('');
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);
  const text = reason === 'otro' ? other : reason;

  const confirm = async () => {
    if (text.trim().length < 2) return setError('Elige un motivo o escríbelo.');
    setSending(true);
    const r = await repo.apply(c.id, { type: 'withdraw', reason: text }, 'conductor');
    setSending(false);
    if (!r.ok) return setError(r.error);
    track('request_withdrawn', { caseId: c.id });
    setOpen(false);
  };

  return (
    <>
      <button onClick={() => { setOpen(true); setReason(''); setOther(''); setError(undefined); }}
        className="inline-flex min-h-11 items-center self-start rounded-[var(--radius-ui)] px-1 text-[15px] font-medium text-ink underline underline-offset-2 hover:bg-soft">
        Ya no necesito ayuda
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="¿Cancelar la solicitud?"
        footer={<>
          <Button variant="secondary" onClick={() => setOpen(false)}>Seguir esperando</Button>
          <Button variant="primary" loading={sending} onClick={confirm}>Sí, cancelar</Button>
        </>}>
        <p>{c.assignment
          ? `La grúa de ${c.assignment.providerName} ya está asignada. Avisaremos para que no vaya.`
          : 'Dejaremos de buscar asistencia para ti.'}</p>
        <fieldset className="mt-4">
          <legend className="mb-2 text-[14px] font-semibold">¿Por qué?</legend>
          <div className="flex flex-col gap-2">
            {[...REASONS, 'otro'].map((r) => (
              <label key={r} className={clsx(
                'flex min-h-12 cursor-pointer items-center gap-3 rounded-[var(--radius-ui)] border px-3.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-indigo',
                reason === r ? 'border-indigo bg-soft shadow-[inset_0_0_0_1px_var(--color-indigo)]' : 'border-line-strong bg-surface hover:bg-soft',
              )}>
                <input type="radio" name="withdraw" checked={reason === r} onChange={() => { setReason(r); setError(undefined); }} className="size-5 accent-[var(--color-indigo)] focus:outline-none" />
                {r === 'otro' ? 'Otro motivo' : r}
              </label>
            ))}
          </div>
          {reason === 'otro' && <TextField className="mt-3" label="Cuéntanos el motivo" value={other} onChange={(e) => { setOther(e.target.value); setError(undefined); }} />}
        </fieldset>
        {error && <p role="alert" className="mt-3 text-[14px] font-medium text-danger">{error}</p>}
      </Dialog>
    </>
  );
}
