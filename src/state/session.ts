import { createStore, useStore } from '../lib/store';

/**
 * Console session. The manager console is a separate product with its own
 * sign-in; the driver app has none (the driver arrives through the insurer's
 * link). There is no real authentication: signing in only stores the name.
 */
export const CONSOLE_USER = { name: 'Javier Navarro', email: 'javier.navarro@mutuasolana.es', initials: 'JN', team: 'Centro de asistencia' };

interface SessionState { user: string | null }

export const sessionStore = createStore<SessionState>(() => ({ user: null }), {
  key: 'alligo-session',
  version: 1,
  pick: (s) => s,
});

export const useSession = () => useStore(sessionStore, (s) => s.user);
export const signIn = () => sessionStore.set({ user: CONSOLE_USER.name });
export const signOut = () => sessionStore.set({ user: null });
