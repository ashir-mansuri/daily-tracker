import { emptyDayLog } from '../data/sample';
import type { AppData, Bill, DayLog, DayTypeId, ISODate, Routine } from '../types';
import { convert } from './currency';
import { cycleDayType } from './cycle';
import { trainingFor } from './gym';
import { addDays, daysBetween, daysInMonth, fromISO, toISO } from './date';
import { pct } from './format';

const EMPTY_DAY: DayLog = Object.freeze(emptyDayLog()) as DayLog;

export function getDay(data: AppData, date: ISODate): DayLog {
  return data.byDate[date] ?? EMPTY_DAY;
}

export function dayTypeFor(data: AppData, date: ISODate): DayTypeId {
  return data.byDate[date]?.dayType ?? cycleDayType(date);
}

export function routineFor(data: AppData, date: ISODate): Routine {
  return data.routinesByDayType[dayTypeFor(data, date)];
}

export interface Ratio {
  done: number;
  total: number;
  pct: number;
}

const ratio = (done: number, total: number): Ratio => ({ done, total, pct: pct(done, total) });

export interface Completion {
  schedule: Ratio;
  skin: Ratio;
  trackers: Ratio;
  habits: Ratio;
  overall: Ratio;
}

/** Overall = every checkable item of the day counted once. */
export function completionFor(data: AppData, date: ISODate): Completion {
  const day = getDay(data, date);
  const { schedule, supplements, habits } = data.templates;
  const routine = routineFor(data, date);
  const steps = [...routine.morning, ...routine.night, ...routine.hair];
  const ids = (arr: { id: string }[]) => new Set(arr.map((x) => x.id));

  const scheduleIds = ids(schedule);
  const stepIds = ids(steps);
  const supIds = ids(supplements);
  const habitIds = ids(habits);

  const scheduleDone = day.scheduleDone.filter((id) => scheduleIds.has(id)).length;
  const skinDone = day.routineDone.filter((id) => stepIds.has(id)).length;
  const habitsDone = day.habitsDone.filter((id) => habitIds.has(id)).length;

  // Trackers: each supplement + water goal + reading goal + mood + energy (+ workout on training days).
  const training = trainingFor(data, date).split || data.workouts[date] ? 1 : 0;
  const trackerTotal = supplements.length + 4 + training;
  const trackerDone =
    (training && data.workouts[date]?.completed ? 1 : 0) +
    day.supplementsTaken.filter((id) => supIds.has(id)).length +
    (day.water >= data.prefs.waterGoal ? 1 : 0) +
    (day.readingMin >= data.prefs.readingGoal ? 1 : 0) +
    (day.mood ? 1 : 0) +
    (day.energy ? 1 : 0);

  const done = scheduleDone + skinDone + trackerDone + habitsDone;
  const total = schedule.length + steps.length + trackerTotal + habits.length;

  return {
    schedule: ratio(scheduleDone, schedule.length),
    skin: ratio(skinDone, steps.length),
    trackers: ratio(trackerDone, trackerTotal),
    habits: ratio(habitsDone, habits.length),
    overall: ratio(done, total),
  };
}

/* ---------- Bills ---------- */

function occurrenceIn(bill: Bill, year: number, month0: number): ISODate {
  return toISO(new Date(year, month0, Math.min(bill.dueDay, daysInMonth(year, month0))));
}

/** The bill's occurrence in the current cycle (this month, or this year for yearly bills). */
export function currentOccurrence(bill: Bill, today: ISODate): ISODate {
  const d = fromISO(today);
  if (bill.cadence === 'yearly') return occurrenceIn(bill, d.getFullYear(), (bill.dueMonth ?? 1) - 1);
  return occurrenceIn(bill, d.getFullYear(), d.getMonth());
}

export function nextOccurrenceAfter(bill: Bill, occ: ISODate): ISODate {
  const d = fromISO(occ);
  if (bill.cadence === 'yearly') return occurrenceIn(bill, d.getFullYear() + 1, d.getMonth());
  return occurrenceIn(bill, d.getFullYear(), d.getMonth() + 1);
}

export type BillState = 'paid' | 'overdue' | 'due-soon' | 'upcoming';

export interface BillStatus {
  occurrence: ISODate;
  paid: boolean;
  /** The date that matters now: the unpaid occurrence, or the next one once paid. */
  nextDue: ISODate;
  daysUntil: number;
  state: BillState;
}

export function billStatus(bill: Bill, today: ISODate): BillStatus {
  const occurrence = currentOccurrence(bill, today);
  const paid = bill.paidCycles.includes(occurrence);
  const nextDue = paid ? nextOccurrenceAfter(bill, occurrence) : occurrence;
  const daysUntil = daysBetween(today, nextDue);
  const state: BillState = paid ? 'paid' : daysUntil < 0 ? 'overdue' : daysUntil <= 7 ? 'due-soon' : 'upcoming';
  return { occurrence, paid, nextDue, daysUntil, state };
}

export function monthlyEquivalent(bill: Bill): number {
  return bill.cadence === 'yearly' ? bill.amount / 12 : bill.amount;
}

/** Bills due on a given date (for calendar markers). */
export function billsDueOn(bills: Bill[], date: ISODate): Bill[] {
  const d = fromISO(date);
  return bills.filter((b) => {
    if (b.cadence === 'yearly' && (b.dueMonth ?? 1) - 1 !== d.getMonth()) return false;
    return occurrenceIn(b, d.getFullYear(), d.getMonth()) === date;
  });
}

/* ---------- Spending ---------- */

/** Daily totals in the display currency. */
export function spendByDay(data: AppData, dates: ISODate[]): number[] {
  const { displayCurrency, ratesPerUSD } = data.prefs;
  const totals = new Map<ISODate, number>(dates.map((d) => [d, 0]));
  for (const e of data.weeklySpend) {
    if (totals.has(e.date)) totals.set(e.date, (totals.get(e.date) ?? 0) + convert(e.amount, e.currency, displayCurrency, ratesPerUSD));
  }
  return dates.map((d) => totals.get(d) ?? 0);
}

/* ---------- Reminders ---------- */

export interface Reminder {
  id: string;
  kind: 'event' | 'bill' | 'products' | 'groceries';
  title: string;
  when: string;
  sortKey: string;
  date?: ISODate;
  tone: 'rose' | 'sand' | 'sky' | 'sage' | 'lilac' | 'stone';
}

export function upcomingReminders(data: AppData, today: ISODate, horizonDays = 7): Reminder[] {
  const until = addDays(today, horizonDays);
  const out: Reminder[] = [];
  for (const e of data.events) {
    if (e.date >= today && e.date <= until) {
      out.push({
        id: e.id,
        kind: 'event',
        title: e.title,
        when: e.time ? `${e.date}T${e.time}` : e.date,
        sortKey: `${e.date}${e.time ?? '99:99'}`,
        date: e.date,
        tone: e.kind === 'appointment' ? 'rose' : e.kind === 'reminder' ? 'sand' : 'sky',
      });
    }
  }
  for (const b of data.bills) {
    const s = billStatus(b, today);
    if (!s.paid && s.daysUntil <= horizonDays) {
      out.push({
        id: b.id,
        kind: 'bill',
        title: `${b.name} bill`,
        when: s.nextDue,
        sortKey: `${s.nextDue}00:00`,
        date: s.nextDue,
        tone: s.state === 'overdue' ? 'rose' : 'sand',
      });
    }
  }
  out.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  return out;
}
