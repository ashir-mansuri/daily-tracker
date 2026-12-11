import { PRAYER_LABEL } from '../data/wellness';
import type { AppData, ISODate, NotificationRule, TabId } from '../types';
import { addDays, formatMedium, formatTime, weekdayIndex } from './date';
import { atTime, prayerTimesFor, toHHMM } from './prayer';
import { upcomingCycleEvents } from './period';

/** One concrete firing of a rule. `key` is unique per rule and day, so a reminder never fires twice. */
export interface Occurrence {
  key: string;
  ruleId: string;
  at: Date;
  title: string;
  body: string;
  tab: TabId;
}

const isFemale = (data: AppData) => data.bodyProfile.sex === 'female';

/** Rules that can fire with this profile (cycle rules need a Female profile). */
export function activeRules(data: AppData): NotificationRule[] {
  return data.notificationRules.filter((r) => r.enabled && (r.kind !== 'cycle' || isFemale(data)));
}

export function describeRule(rule: NotificationRule): string {
  if (rule.kind === 'salah') {
    const name = PRAYER_LABEL[rule.prayer];
    return rule.offsetMin ? `${rule.offsetMin} min before ${name}` : `At ${name}`;
  }
  if (rule.kind === 'cycle') {
    const what = rule.event === 'period' ? 'expected period' : 'ovulation window';
    return rule.daysBefore ? `${rule.daysBefore} day${rule.daysBefore === 1 ? '' : 's'} before ${what}` : `When ${what} starts`;
  }
  return rule.title;
}

/** Everything that fires on `iso` for the given rules, earliest first. */
export function occurrencesOn(data: AppData, iso: ISODate, rules = activeRules(data)): Occurrence[] {
  const out: Occurrence[] = [];
  const times = prayerTimesFor(data.salahSettings, iso);
  for (const rule of rules) {
    if (rule.kind === 'salah') {
      // Skip a prayer already logged for the day.
      if (data.salahByDate[iso]?.prayers[rule.prayer]) continue;
      const prayerAt = times.at[rule.prayer];
      const name = PRAYER_LABEL[rule.prayer];
      out.push({
        key: `${rule.id}@${iso}`,
        ruleId: rule.id,
        at: new Date(prayerAt.getTime() - rule.offsetMin * 60_000),
        title: rule.offsetMin ? `${name} in ${rule.offsetMin} min` : `Time for ${name}`,
        body: `${name} at ${formatTime(toHHMM(prayerAt))}`,
        tab: 'wellness',
      });
    } else if (rule.kind === 'cycle') {
      const target = addDays(iso, rule.daysBefore);
      const hit = upcomingCycleEvents(data.cycleData, target, target).find((e) => e.event === rule.event);
      if (!hit) continue;
      const when = rule.daysBefore === 0 ? 'today' : rule.daysBefore === 1 ? 'tomorrow' : `on ${formatMedium(target)}`;
      out.push({
        key: `${rule.id}@${iso}`,
        ruleId: rule.id,
        at: atTime(iso, rule.time),
        title: rule.event === 'period' ? 'Period expected soon' : 'Ovulation window',
        body: rule.event === 'period' ? `Your period is expected ${when}.` : `Your estimated fertile window starts ${when}.`,
        tab: 'wellness',
      });
    } else if (rule.days.includes(weekdayIndex(iso))) {
      out.push({
        key: `${rule.id}@${iso}`,
        ruleId: rule.id,
        at: atTime(iso, rule.time),
        title: rule.title,
        body: rule.body,
        tab: 'wellness',
      });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** The next few reminders from `now`, looking up to a week ahead. */
export function upcoming(data: AppData, now: Date, today: ISODate, limit = 3): Occurrence[] {
  const rules = activeRules(data);
  if (!rules.length) return [];
  const out: Occurrence[] = [];
  for (let i = 0; i < 8 && out.length < limit; i++) {
    out.push(...occurrencesOn(data, addDays(today, i), rules).filter((o) => o.at > now));
  }
  return out.slice(0, limit);
}
