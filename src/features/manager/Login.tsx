import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CONSOLE_USER, signIn } from '../../state/session';
import { Button, TextField, inputCls } from '../../ui/primitives';
import { IconEye, IconEyeOff } from '../../ui/icons';
import { AnimatedLogo } from '../../ui/AnimatedLogo';

/**
 * Sign-in for the insurer's console. Fields come pre-filled so anyone can
 * enter in one click; nothing is checked against a server.
 */
export function Login() {
  const [email, setEmail] = useState(CONSOLE_USER.email);
  const [password, setPassword] = useState('solana-demo');
  const [show, setShow] = useState(false);
  const [emailError, setEmailError] = useState<string>();
  const [pwError, setPwError] = useState<string>();
  const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
  const emailMsg = (v: string) => (!v.trim() ? 'Enter your work email.' : validEmail(v) ? undefined : 'Enter a valid email, like name@solanamutual.com.');
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const eErr = emailMsg(email);
    const pErr = password ? undefined : 'Enter your password.';
    setEmailError(eErr); setPwError(pErr);
    if (eErr) return emailRef.current?.focus();
    if (pErr) return document.getElementById('pw')?.focus();
    setBusy(true);
    await new Promise((r) => setTimeout(r, 500));
    signIn();
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-soft px-4 py-10">
      <div className="w-full max-w-[400px]">
        <AnimatedLogo className="mx-auto w-[140px]" />
        <div className="mt-6 rounded-[var(--radius-ui)] border border-line bg-surface p-6">
          <h1 ref={heading} tabIndex={-1} className="text-center text-[24px] font-bold leading-[30px] outline-none">Assistance console</h1>
          <p className="mt-1 text-center text-[15px] text-ink-2">Solana Mutual · sign-in for the assistance team</p>
          <form onSubmit={submit} noValidate className="mt-5 flex flex-col gap-4">
            {/* Checked when leaving the field, not while typing; the message goes as soon as it's fixed. */}
            <TextField ref={emailRef} label="Work email" type="email" autoComplete="username" value={email} error={emailError}
              onChange={(e) => { setEmail(e.target.value); if (emailError && !emailMsg(e.target.value)) setEmailError(undefined); }}
              onBlur={(e) => setEmailError(emailMsg(e.target.value))} />
            <div>
              <label htmlFor="pw" className="mb-1.5 block text-[14px] font-semibold text-ink">Password</label>
              <div className="relative">
                <input id="pw" type={show ? 'text' : 'password'} autoComplete="current-password" value={password}
                  aria-invalid={!!pwError} aria-describedby={pwError ? 'pw-err' : undefined}
                  onChange={(e) => { setPassword(e.target.value); if (e.target.value) setPwError(undefined); }} className={inputCls(pwError) + ' min-h-12 pr-12'} />
                {/* Show/hide: lets people check what they typed. Same 44 px target as every other control. */}
                <button type="button" onClick={() => setShow((v) => !v)} aria-pressed={show}
                  aria-label={show ? 'Hide password' : 'Show password'}
                  className="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-[var(--radius-ui)] text-ink-2 hover:text-ink">
                  {show ? <IconEyeOff size={20} /> : <IconEye size={20} />}
                </button>
              </div>
              {pwError && <p id="pw-err" className="mt-1.5 text-[14px] font-medium text-danger">{pwError}</p>}
            </div>
            <Button type="submit" variant="dark" size="lg" block loading={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
          </form>
        </div>
        <p className="mt-4 text-center text-[13px] text-ink-2">
          <a href="./index.html#/" className="inline-flex min-h-11 items-center underline underline-offset-2">Back to the start screen</a>
        </p>
      </div>
    </main>
  );
}
