import type { AppData, CycleData, ISODate, Tone } from '../types';
import { addDays, daysBetween } from './date';

/**
 * Cycle predictions from the last logged period start and the average cycle
 * and period lengths. Ovulation is estimated 14 days before the next period;
 * the fertile window runs from 5 days before ovulation to 1 day after.
 * These are calendar estimates, not medical advice or contraception.
 */

export type Phase = 'menstrual' | 'follicular' | 'ovulation' | 'luteal';

export const PHASES: Record<Phase, { label: string; tone: Tone; hint: string }> = {
  menstrual: { label: 'Menstrual', tone: 'rose', hint: 'Period days. Rest, warmth and iron-rich food help.' },
  follicular: { label: 'Follicular', tone: 'sky', hint: 'Energy usually rises. A good stretch for harder training.' },
  ovulation: { label: 'Ovulation Window', tone: 'lilac', hint: 'Fertile window. Ovulation is estimated in the middle of it.' },
  luteal: { label: 'Luteal', tone: 'sand', hint: 'Energy can dip toward the end. Keep sleep and meals steady.' },
};

/** Day-of-cycle landmarks for a cycle of `length` days with `period` bleeding days. */
export function landmarks(length: number, period: number) {
  const ovulationDay = Math.max(period + 1, length - 14);
  return { ovulationDay, fertileStart: Math.max(1, ovulationDay - 5), fertileEnd: ovulationDay + 1 };
}

export function phaseOfDay(day: number, length: number, period: number): Phase {
  const { fertileStart, fertileEnd } = landmarks(length, period);
  if (day <= period) return 'menstrual';
  if (day >= fertileStart && day <= fertileEnd) return 'ovulation';
  return day < fertileStart ? 'follicular' : 'luteal';
}

export interface CycleInfo {
  cycleDay: number;
  cycleLength: number;
  periodLength: number;
  phase: Phase;
  /** Start of the cycle `date` falls in (predicted when no newer start was logged). */
  currentStart: ISODate;
  predicted: boolean;
  ovulationDate: ISODate;
  fertileStart: ISODate;
  fertileEnd: ISODate;
  nextStart: ISODate;
  nextEnd: ISODate;
  daysUntilNext: number;
}

export function cycleInfo(c: CycleData, date: ISODate): CycleInfo | null {
  if (!c.lastPeriodStart) return null;
  const since = daysBetween(c.lastPeriodStart, date);
  if (since < 0) return null;
  const L = c.cycleLength;
  const k = Math.floor(since / L);
  const currentStart = addDays(c.lastPeriodStart, k * L);
  const cycleDay = since - k * L + 1;
  const lm = landmarks(L, c.periodLength);
  const nextStart = addDays(currentStart, L);
  return {
    cycleDay,
    cycleLength: L,
    periodLength: c.periodLength,
    phase: phaseOfDay(cycleDay, L, c.periodLength),
    currentStart,
    predicted: k > 0,
    ovulationDate: addDays(currentStart, lm.ovulationDay - 1),
    fertileStart: addDays(currentStart, lm.fertileStart - 1),
    fertileEnd: addDays(currentStart, lm.fertileEnd - 1),
    nextStart,
    nextEnd: addDays(nextStart, c.periodLength - 1),
    daysUntilNext: daysBetween(date, nextStart),
  };
}

export interface DayMark {
  period: 'logged' | 'predicted' | null;
  fertile: boolean;
  ovulation: boolean;
}

/** How a calendar day should be marked: logged or predicted period, fertile window, ovulation. */
export function dayMark(c: CycleData, date: ISODate): DayMark {
  const mark: DayMark = { period: null, fertile: false, ovulation: false };
  const starts = [...(c.lastPeriodStart ? [c.lastPeriodStart] : []), ...c.pastStarts];
  const flow = c.logs[date]?.flow;
  if ((flow && flow !== 'none') || starts.some((s) => { const d = daysBetween(s, date); return d >= 0 && d < c.periodLength; })) {
    mark.period = 'logged';
  }
  if (!c.lastPeriodStart) return mark;
  const since = daysBetween(c.lastPeriodStart, date);
  if (since < 0) return mark;
  const day = (since % c.cycleLength) + 1;
  const lm = landmarks(c.cycleLength, c.periodLength);
  if (!mark.period && since >= c.cycleLength && day <= c.periodLength) mark.period = 'predicted';
  mark.fertile = day >= lm.fertileStart && day <= lm.fertileEnd;
  mark.ovulation = day === lm.ovulationDay;
  return mark;
}

/** Every predicted period start / fertile-window start in [from, to], for reminders and calendar export. */
export function upcomingCycleEvents(c: CycleData, from: ISODate, to: ISODate): { event: 'period' | 'ovulation'; date: ISODate }[] {
  if (!c.lastPeriodStart) return [];
  const out: { event: 'period' | 'ovulation'; date: ISODate }[] = [];
  const lm = landmarks(c.cycleLength, c.periodLength);
  for (let k = 0; k < 60; k++) {
    const start = addDays(c.lastPeriodStart, k * c.cycleLength);
    if (start > to) break;
    const fertile = addDays(start, lm.fertileStart - 1);
    if (k > 0 && start >= from) out.push({ event: 'period', date: start });
    if (fertile >= from && fertile <= to) out.push({ event: 'ovulation', date: fertile });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** Cycle tracking applies only with a Female profile and a logged start. */
export function cycleActive(data: AppData): boolean {
  return data.bodyProfile.sex === 'female' && Boolean(data.cycleData.lastPeriodStart);
}

/** Gentle context for Today and Skin & Hair, only on days where it helps. */
export function cycleHint(data: AppData, date: ISODate): { today: string; skin: string; phase: Phase; day: number } | null {
  if (!cycleActive(data)) return null;
  const info = cycleInfo(data.cycleData, date);
  if (!info) return null;
  if (info.phase === 'menstrual') {
    return {
      phase: info.phase,
      day: info.cycleDay,
      today: `Period day ${info.cycleDay}: go gentle. Lighter training, extra water and rest are all fine today.`,
      skin: 'Period days can leave skin drier and more sensitive. Keep tonight simple and barrier-friendly.',
    };
  }
  if (info.phase === 'luteal' && info.daysUntilNext <= 3) {
    return {
      phase: info.phase,
      day: info.cycleDay,
      today: `Period expected in ${info.daysUntilNext} day${info.daysUntilNext === 1 ? '' : 's'}. Plan an easier day if you can.`,
      skin: 'Pre-period days can bring breakouts. Keep actives gentle and don’t over-exfoliate.',
    };
  }
  return null;
}
