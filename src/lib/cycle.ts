import { CYCLE, CYCLE_ANCHOR } from '../config';
import type { DayTypeId, ISODate } from '../types';
import { daysBetween } from './date';

/** The day type a date gets from the repeating 4-day cycle (before any override). */
export function cycleDayType(date: ISODate): DayTypeId {
  const n = daysBetween(CYCLE_ANCHOR, date);
  return CYCLE[((n % CYCLE.length) + CYCLE.length) % CYCLE.length];
}
