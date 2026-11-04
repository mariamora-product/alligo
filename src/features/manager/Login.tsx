import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CONSOLE_USER, signIn } from '../../state/session';
import { Button, TextField } from '../../ui/primitives';
import { AnimatedLogo } from '../../ui/AnimatedLogo';

/**
 * Sign-in for the insurer's console. Fields come pre-filled so anyone can
 * enter in one click; nothing is checked against a server.
 */
export function Login() {
  const [email, setEmail] = useState(CONSOLE_USER.email);
  const [password, setPassword] = useState('••••••••••');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.includes('@') || !password) return setError('Enter your work email and password.');
    setError(undefined);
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
            <TextField label="Work email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
            <TextField label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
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
