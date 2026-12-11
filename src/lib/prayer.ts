import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PolarCircleResolution, PrayerTimes, SunnahTimes } from 'adhan';
import { PRAYER_IDS } from '../data/wellness';
import type { AppData, ISODate, PrayerId, SalahLog, SalahSettings } from '../types';
import { addDays, fromISO } from './date';

/**
 * Prayer times for a day, calculated on the device (adhan, MIT) so they work
 * offline. Without a location, or for a prayer the sun can't define (polar
 * nights), the manual time is used instead. Times are in this device's zone.
 */
export interface DayPrayerTimes {
  at: Record<PrayerId, Date>;
  hhmm: Record<PrayerId, string>;
  sunrise: Date | null;
  /** Start of the last third of the night, a good Tahajjud time. */
  lastThird: Date | null;
  source: 'auto' | 'manual';
  /** Auto was asked for but couldn't be used (no location, or a polar day with out-of-order times). */
  fallback: null | 'no-location' | 'polar';
}

const pad = (n: number) => String(n).padStart(2, '0');
export const toHHMM = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const valid = (d: Date | null | undefined): d is Date => d instanceof Date && !Number.isNaN(d.getTime());

export function atTime(iso: ISODate, hhmm: string): Date {
  const d = fromISO(iso);
  const [h, m] = hhmm.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return d;
}

const cache = new Map<string, DayPrayerTimes>();

export function prayerTimesFor(s: SalahSettings, iso: ISODate): DayPrayerTimes {
  const key = JSON.stringify([s.mode, s.location, s.method, s.asr, s.manualTimes, iso]);
  const hit = cache.get(key);
  if (hit) return hit;
  if (cache.size > 200) cache.clear();

  const manual = Object.fromEntries(PRAYER_IDS.map((p) => [p, atTime(iso, s.manualTimes[p])])) as Record<PrayerId, Date>;
  let result: DayPrayerTimes = {
    at: manual,
    hhmm: { ...s.manualTimes },
    sunrise: null,
    lastThird: null,
    source: 'manual',
    fallback: s.mode === 'auto' ? (s.location ? 'polar' : 'no-location') : null,
  };

  if (s.mode === 'auto' && s.location) {
    try {
      const coords = new Coordinates(s.location.lat, s.location.lng);
      const params = CalculationMethod[s.method]();
      params.madhab = s.asr === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
      params.highLatitudeRule = HighLatitudeRule.recommended(coords);
      // Polar day/night: borrow times from the nearest latitude where the sun still rises and sets.
      params.polarCircleResolution = PolarCircleResolution.AqrabBalad;
      const t = new PrayerTimes(coords, fromISO(iso), params);
      const at = Object.fromEntries(PRAYER_IDS.map((p) => [p, t[p]])) as Record<PrayerId, Date>;
      const ordered = PRAYER_IDS.every((p, i) => valid(at[p]) && (i === 0 || at[p] > at[PRAYER_IDS[i - 1]]));
      if (!ordered) throw new Error('polar');
      let lastThird: Date | null = null;
      try {
        const sunnah = new SunnahTimes(t);
        lastThird = valid(sunnah.lastThirdOfTheNight) ? sunnah.lastThirdOfTheNight : null;
      } catch {
        lastThird = null;
      }
      result = {
        at,
        hhmm: Object.fromEntries(PRAYER_IDS.map((p) => [p, toHHMM(at[p])])) as Record<PrayerId, string>,
        sunrise: valid(t.sunrise) ? t.sunrise : null,
        lastThird,
        source: 'auto',
        fallback: null,
      };
    } catch {
      // Keep the manual fallback.
    }
  }
  cache.set(key, result);
  return result;
}

/** The next prayer still ahead of `now` today, or null after Isha. */
export function nextPrayer(times: DayPrayerTimes, now: Date): { id: PrayerId; at: Date } | null {
  for (const id of PRAYER_IDS) if (times.at[id] > now) return { id, at: times.at[id] };
  return null;
}

export function salahCount(log: SalahLog | undefined): { done: number; late: number } {
  const statuses = Object.values(log?.prayers ?? {});
  return { done: statuses.length, late: statuses.filter((s) => s === 'late').length };
}

/** Consecutive days with all five prayers logged, ending at `date` (or the day before, while `date` is unfinished). */
export function salahStreak(data: AppData, date: ISODate): number {
  let day = salahCount(data.salahByDate[date]).done === 5 ? date : addDays(date, -1);
  let n = 0;
  while (n < 3700 && salahCount(data.salahByDate[day]).done === 5) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

/** Whether Salah tracking is in use, so Today only shows the card to people who use it. */
export function salahInUse(data: AppData, today: ISODate): boolean {
  if (data.salahSettings.location || data.notificationRules.some((r) => r.kind === 'salah' && r.enabled)) return true;
  for (let i = 0; i < 14; i++) if (data.salahByDate[addDays(today, -i)]) return true;
  return false;
}
