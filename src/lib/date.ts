import type { ISODate } from '../types';

/** All dates are local calendar dates. Parsing 'YYYY-MM-DD' with new Date(str) would give UTC midnight. */
export const LOCALE = 'en-IN';

const pad = (n: number) => String(n).padStart(2, '0');

export function toISO(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromISO(iso: ISODate): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: ISODate, n: number): ISODate {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function daysBetween(from: ISODate, to: ISODate): number {
  const a = fromISO(from);
  const b = fromISO(to);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

/** Monday = 0 … Sunday = 6 */
export function weekdayIndex(iso: ISODate): number {
  return (fromISO(iso).getDay() + 6) % 7;
}

export function startOfWeek(iso: ISODate): ISODate {
  return addDays(iso, -weekdayIndex(iso));
}

export function weekDates(iso: ISODate): ISODate[] {
  const start = startOfWeek(iso);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function monthKey(iso: ISODate): string {
  return iso.slice(0, 7);
}

export function daysInMonth(year: number, month0: number): number {
  return new Date(year, month0 + 1, 0).getDate();
}

/** 6×7 grid of dates covering the month, starting on Monday. */
export function monthGrid(year: number, month0: number): ISODate[] {
  const first = toISO(new Date(year, month0, 1));
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(LOCALE, opts);
const fWeekdayShort = fmt({ weekday: 'short' });
const fWeekdayLong = fmt({ weekday: 'long' });
const fLong = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
const fMedium = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
const fShort = fmt({ day: 'numeric', month: 'short' });
const fMonth = fmt({ month: 'long', year: 'numeric' });

export const formatWeekdayShort = (iso: ISODate) => fWeekdayShort.format(fromISO(iso));
export const formatWeekdayLong = (iso: ISODate) => fWeekdayLong.format(fromISO(iso));
export const formatLong = (iso: ISODate) => fLong.format(fromISO(iso));
export const formatMedium = (iso: ISODate) => fMedium.format(fromISO(iso));
export const formatShort = (iso: ISODate) => fShort.format(fromISO(iso));
export const formatMonth = (year: number, month0: number) => fMonth.format(new Date(year, month0, 1));

export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12} ${suffix}` : `${h12}:${pad(m)} ${suffix}`;
}

export function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function formatDuration(min: number): string {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** 'Today', 'Tomorrow', 'Yesterday', 'In 3 days', '2 days ago' */
export function relativeDay(iso: ISODate, today: ISODate): string {
  const diff = daysBetween(today, iso);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1 && diff < 7) return `In ${diff} days`;
  if (diff < -1 && diff > -7) return `${-diff} days ago`;
  return formatShort(iso);
}

export function greetingFor(date: Date): string {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 17) return 'Good afternoon';
  if (h >= 17 && h < 22) return 'Good evening';
  return 'Hello, night owl';
}

/** "Just now", "12 min ago", "Today, 1:40 am", "9 Dec, 6:05 pm" for an ISO timestamp. */
export function formatTimestamp(iso: string, now = new Date()): string {
  const t = new Date(iso);
  if (!Number.isFinite(t.getTime())) return 'at an unknown time'; // Intl throws on Invalid Date
  const diffMin = Math.round((now.getTime() - t.getTime()) / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  const time = new Intl.DateTimeFormat(LOCALE, { hour: 'numeric', minute: '2-digit' }).format(t);
  if (toISO(t) === toISO(now)) return `Today, ${time}`;
  return `${formatShort(toISO(t))}, ${time}`;
}
