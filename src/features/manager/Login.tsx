import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CONSOLE_USER, signIn } from '../../state/session';
import { Button, Logo, TextField } from '../../ui/primitives';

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
    if (!email.includes('@') || !password) return setError('Escribe tu correo de trabajo y tu contraseña.');
    setError(undefined);
    setBusy(true);
    await new Promise((r) => setTimeout(r, 500));
    signIn();
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-soft px-4 py-10">
      <div className="w-full max-w-[400px]">
        <Logo className="mx-auto w-[140px]" />
        <div className="mt-6 rounded-[var(--radius-ui)] border border-line bg-surface p-6">
          <h1 ref={heading} tabIndex={-1} className="text-center text-[24px] font-bold leading-[30px] outline-none">Consola de asistencia</h1>
          <p className="mt-1 text-center text-[15px] text-ink-2">Mutua Solana · acceso para el equipo de asistencia</p>
          <form onSubmit={submit} noValidate className="mt-5 flex flex-col gap-4">
            <TextField label="Correo de trabajo" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
            <TextField label="Contraseña" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <Button type="submit" variant="dark" size="lg" block loading={busy}>{busy ? 'Entrando…' : 'Entrar'}</Button>
          </form>
        </div>
        <p className="mt-4 text-center text-[13px] text-ink-2">
          <a href="./index.html#/" className="inline-flex min-h-11 items-center underline underline-offset-2">Volver a la pantalla inicial</a>
        </p>
      </div>
    </main>
  );
}
