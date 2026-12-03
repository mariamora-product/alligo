import { useEffect, useState } from 'react';
import { BatteryFull, Signal, Wifi } from 'lucide-react';

/** The phone's own top line, on the header's navy: the time, the camera island, signal and battery. Decorative. */
export function PhoneStatusBar() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(t); }, []);
  return (
    <div aria-hidden="true" className="sticky top-0 z-40 flex h-11 shrink-0 items-center justify-between bg-indigo px-7 text-white shadow-[0_1px_0_var(--color-indigo)]">
      <span className="text-[15px] font-semibold tabular">{now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
      <span className="absolute left-1/2 top-2 h-7 w-[118px] -translate-x-1/2 rounded-full bg-black" />
      <span className="flex items-center gap-1.5"><Signal size={16} strokeWidth={2.5} /><Wifi size={16} strokeWidth={2.5} /><BatteryFull size={20} strokeWidth={2} /></span>
    </div>
  );
}
