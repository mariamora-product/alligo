import { useEffect, useRef, useState } from 'react';
import { BatteryFull, Signal, Wifi } from 'lucide-react';
import { IconChevronLeft } from '../../ui/icons';

/**
 * The driver app on a wide screen, as in the SRC demo: a phone drawn on the brand navy, with the real app inside at
 * phone width (an iframe, so every phone layout, sheet and toast behaves exactly as on a phone). It reads at once as a
 * mobile app, scrolls inside, and keeps the action bar at thumb height. Outside the phone: back to the demo start, and
 * over to the agent console. On a phone, or inside the side-by-side view, there is no frame.
 */
export const SHOWCASE_QUERY = '(min-width: 768px) and (min-height: 520px)';

/** One fixed phone (414 × 868, an iPhone 15 at 1×): it never squashes; on a short window it scales down whole. */
const PHONE_W = 414, PHONE_H = 868;
function useFit() {
  const calc = () => Math.min(1, (window.innerHeight - 112) / PHONE_H, (window.innerWidth - 48) / PHONE_W);
  const [s, setS] = useState(calc);
  useEffect(() => { const on = () => setS(calc()); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  return s;
}

export function PhoneShowcase() {
  const frame = useRef<HTMLIFrameElement>(null);
  const scale = useFit();
  // The app's own address follows the phone, so a reload or a shared link opens the same screen.
  const [src] = useState(() => `./driver.html?embed=phone${window.location.hash}`);
  useEffect(() => {
    const f = frame.current;
    if (!f) return;
    let off = () => {};
    const attach = () => {
      const w = f.contentWindow;
      if (!w) return;
      const sync = () => history.replaceState(null, '', `${window.location.pathname}${w.location.hash}`);
      w.addEventListener('hashchange', sync);
      sync();
      off = () => w.removeEventListener('hashchange', sync);
    };
    f.addEventListener('load', attach);
    return () => { f.removeEventListener('load', attach); off(); };
  }, []);

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-indigo">
      <nav aria-label="Demo" className="absolute inset-x-6 top-6 flex justify-between">
        <a href="./index.html#/" className={PILL}><IconChevronLeft size={16} /> Demo start</a>
        <a href="./index.html#/console" className={PILL}>Agent console <IconChevronLeft size={16} className="rotate-180" /></a>
      </nav>
      <div className="flex shrink-0 flex-col rounded-[58px] bg-[#0e101e] p-3 shadow-[0_0_0_2px_rgba(110,116,150,0.5),0_30px_80px_rgba(0,0,0,0.45)]"
        style={{ width: PHONE_W, height: PHONE_H, transform: `translateY(24px) scale(${scale})` }}>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[46px] bg-indigo">
          <StatusBar />
          <iframe ref={frame} src={src} title="allígo, the driver app" className="min-h-0 w-full flex-1 border-0 bg-canvas" />
        </div>
      </div>
    </div>
  );
}

const PILL = 'inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/30 px-4 text-[14px] font-medium text-white transition-colors hover:border-white/60 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

/** The phone's own top line, on the header's navy: the time, the camera island, signal and battery. Decorative. */
function StatusBar() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(t); }, []);
  return (
    <div aria-hidden="true" className="relative flex h-11 shrink-0 items-center justify-between px-7 text-white">
      <span className="text-[15px] font-semibold tabular">{now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
      <span className="absolute left-1/2 top-2 h-7 w-[118px] -translate-x-1/2 rounded-full bg-black" />
      <span className="flex items-center gap-1.5"><Signal size={16} strokeWidth={2.5} /><Wifi size={16} strokeWidth={2.5} /><BatteryFull size={20} strokeWidth={2} /></span>
    </div>
  );
}
