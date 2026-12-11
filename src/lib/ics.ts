import type { AppData, CustomRule, ISODate } from '../types';
import { addDays, weekdayIndex } from './date';
import { atTime } from './prayer';
import { activeRules, occurrencesOn } from './reminders';

/**
 * iCalendar export of the enabled reminders, so phones alert even when the
 * app is closed. Times are "floating" (no time zone): each device fires them
 * at that local clock time.
 * - Salah: one event per prayer per day for the next `days` days (times shift daily).
 * - Cycle: the next few predicted dates.
 * - Custom: one weekly repeating event per rule.
 */

const BYDAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
const pad = (n: number) => String(n).padStart(2, '0');

const local = (d: Date) =>
  `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const utcStamp = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

/** RFC 5545 text escaping. */
export const escapeText = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Fold lines longer than 75 octets (UTF-8 aware). */
export function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (bytes + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = '';
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join('\r\n ');
}

function event(lines: string[], uid: string, stamp: string, start: Date, title: string, body: string, extra: string[] = []) {
  lines.push(
    'BEGIN:VEVENT',
    `UID:${uid}@daily-tracker`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${local(start)}`,
    `DTEND:${local(new Date(start.getTime() + 15 * 60_000))}`,
    `SUMMARY:${escapeText(title)}`,
    ...(body ? [`DESCRIPTION:${escapeText(body)}`] : []),
    'TRANSP:TRANSPARENT',
    ...extra,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(title)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
  );
}

/** First matching weekday from today, so DTSTART agrees with the RRULE. */
function firstOn(rule: CustomRule, today: ISODate): Date {
  for (let i = 0; i < 7; i++) {
    const d = addDays(today, i);
    if (rule.days.includes(weekdayIndex(d))) return atTime(d, rule.time);
  }
  return atTime(today, rule.time);
}

export function buildIcs(data: AppData, today: ISODate, now = new Date(), days = 30): { text: string; count: number } {
  const stamp = utcStamp(now);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Daily tracker//Reminders//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Daily reminders'];
  const rules = activeRules(data);
  let count = 0;

  // Salah and cycle: concrete dates. Cycle reminders look further ahead (about three cycles).
  const timed = rules.filter((r) => r.kind !== 'custom');
  const horizon = Math.max(days, rules.some((r) => r.kind === 'cycle') ? 100 : 0);
  for (let i = 0; i < horizon; i++) {
    const iso = addDays(today, i);
    const dayRules = i < days ? timed : timed.filter((r) => r.kind === 'cycle');
    for (const o of occurrencesOn(data, iso, dayRules)) {
      if (o.at < now) continue;
      event(lines, `${o.key}`, stamp, o.at, o.title, o.body);
      count++;
    }
  }

  for (const rule of rules) {
    if (rule.kind !== 'custom' || rule.days.length === 0) continue;
    const rrule = `RRULE:FREQ=WEEKLY;BYDAY=${rule.days.map((d) => BYDAY[d]).join(',')}`;
    event(lines, `${rule.id}-weekly`, stamp, firstOn(rule, today), rule.title, rule.body, [rrule]);
    count++;
  }

  lines.push('END:VCALENDAR');
  return { text: lines.map(fold).join('\r\n') + '\r\n', count };
}

export const ICS_FILENAME = 'daily-tracker-reminders.ics';
