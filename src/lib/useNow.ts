import { useEffect, useState } from 'react';

/** The current time, refreshed every `ms` and whenever the page becomes visible again. */
export function useNow(ms = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = window.setInterval(tick, ms);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [ms]);
  return now;
}

/** "in 3h 16m" / "in 12 min" for a time later today. */
export function untilLabel(target: Date, now: Date): string {
  const min = Math.max(0, Math.round((target.getTime() - now.getTime()) / 60_000));
  if (min < 60) return `in ${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `in ${h}h ${m}m` : `in ${h}h`;
}
