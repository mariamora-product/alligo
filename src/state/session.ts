import { createStore, useStore } from '../lib/store';

/**
 * Console session. The manager console is a separate product with its own
 * sign-in; the driver app has none (the driver arrives through the insurer's
 * link). There is no real authentication: signing in only stores the name.
 * In the demo the agent starts signed in — a login adds a click and shows nothing new.
 * «Sign out» in the user menu still leads to the sign-in screen, for anyone who wants to see it.
 */
export const CONSOLE_USER = { name: 'Javier Navarro', email: 'javier.navarro@solanamutual.com', initials: 'JN', team: 'Assistance centre' };

interface SessionState { user: string | null }

export const sessionStore = createStore<SessionState>(() => ({ user: CONSOLE_USER.name }), {
  key: 'alligo-session',
  version: 2, // v1 stored «signed out» by default
  pick: (s) => s,
});

export const useSession = () => useStore(sessionStore, (s) => s.user);
export const signIn = () => sessionStore.set({ user: CONSOLE_USER.name });
export const signOut = () => sessionStore.set({ user: null });
