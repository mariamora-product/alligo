import { createStore, useStore } from '../lib/store';
import { IconCheck, IconInfo, IconX } from './icons';

/** Short confirmations. Announced politely; never celebratory. */
interface Toast { id: number; text: string; tone: 'info' | 'done' }
const store = createStore<{ items: Toast[] }>(() => ({ items: [] }));
let seq = 1;

export function toast(text: string, tone: Toast['tone'] = 'done') {
  const t: Toast = { id: seq++, text, tone };
  store.set({ items: [t] }); // one at a time: the newest replaces the previous
  setTimeout(() => dismiss(t.id), 5000);
}
const dismiss = (id: number) => store.set((s) => ({ items: s.items.filter((x) => x.id !== id) }));

export function Toaster() {
  const items = useStore(store, (s) => s.items);
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-[1100] flex w-[min(420px,calc(100vw-24px))] -translate-x-1/2 flex-col gap-2 md:left-auto md:right-4 md:translate-x-0"
      role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className="anim-in on-dark pointer-events-auto flex items-center gap-3 rounded-[var(--radius-ui)] bg-indigo px-4 py-3 text-[15px] text-white">
          {t.tone === 'done' ? <IconCheck size={18} /> : <IconInfo size={18} />}
          <span className="flex-1">{t.text}</span>
          <button aria-label="Close notification" onClick={() => dismiss(t.id)} className="-m-2 flex size-11 items-center justify-center text-white/70 hover:text-white">
            <IconX size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
