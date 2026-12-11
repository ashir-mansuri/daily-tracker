import { CYCLE_LIMITS } from '../data/wellness';
import type { ISODate } from '../types';
import { daysBetween } from './date';

/**
 * Bulk import of past periods. Accepts:
 * - a CSV (or any delimited text) with one period start per line, as
 *   2026-02-12, "12 Feb 2026" or "Feb 12, 2026", optionally followed by the
 *   period length in days;
 * - text copied from a period-tracker report's history list, e.g.
 *   "Nov 13 - Dec 9  6 Days  27 Days" or "Dec 10 - Today  6 Days". Those lines
 *   have no year: the newest is placed on or before today and each older line
 *   steps back a year whenever the month wraps.
 * Nothing is trusted: every date must be a real calendar date, not in the
 * future, and lengths must be in range.
 */

export interface ImportedPeriod {
  start: ISODate;
  days?: number;
}
export interface ParseResult {
  periods: ImportedPeriod[]; // oldest first, de-duplicated
  skipped: number;
  format: 'csv' | 'report' | null;
}

export const MAX_IMPORT_CHARS = 500_000;

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MON = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';
const pad = (n: number) => String(n).padStart(2, '0');

function iso(y: number, m0: number, d: number): ISODate | null {
  if (y < 1970 || y > 2100 || m0 < 0 || m0 > 11 || d < 1 || d > 31) return null;
  const t = new Date(y, m0, d);
  return t.getFullYear() === y && t.getMonth() === m0 && t.getDate() === d ? `${y}-${pad(m0 + 1)}-${pad(d)}` : null;
}
const monthIndex = (s: string) => MONTHS.indexOf(s.slice(0, 3).toLowerCase());

/** One cell → a date with an explicit year, or null. */
function parseDateCell(cell: string): ISODate | null {
  const s = cell.trim().replace(/^"|"$/g, '');
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return iso(+m[1], +m[2] - 1, +m[3]);
  m = new RegExp(`^(\\d{1,2})\\s+${MON},?\\s+(\\d{4})$`, 'i').exec(s);
  if (m) return iso(+m[3], monthIndex(m[2]), +m[1]);
  m = new RegExp(`^${MON}\\s+(\\d{1,2}),?\\s+(\\d{4})$`, 'i').exec(s);
  if (m) return iso(+m[3], monthIndex(m[1]), +m[2]);
  return null;
}

function finish(list: ImportedPeriod[], skipped: number, today: ISODate, format: ParseResult['format']): ParseResult {
  const [pMin, pMax] = CYCLE_LIMITS.period;
  const byDate = new Map<ISODate, ImportedPeriod>();
  for (const p of list) {
    if (p.start > today) {
      skipped++;
      continue;
    }
    const days = p.days !== undefined && p.days >= pMin && p.days <= pMax ? p.days : undefined;
    if (byDate.has(p.start)) skipped++;
    byDate.set(p.start, { start: p.start, ...(days !== undefined && { days }) });
  }
  // Starts closer than 10 days are the same period logged twice: keep the earlier one.
  const sorted = [...byDate.values()].sort((a, b) => a.start.localeCompare(b.start));
  const periods: ImportedPeriod[] = [];
  for (const p of sorted) {
    const prev = periods[periods.length - 1];
    if (prev && daysBetween(prev.start, p.start) < 10) {
      skipped++;
      continue;
    }
    periods.push(p);
  }
  return { periods: periods.slice(-60), skipped: skipped + Math.max(0, periods.length - 60), format: periods.length ? format : null };
}

export function parsePeriodHistory(input: string, today: ISODate): ParseResult {
  const text = input.slice(0, MAX_IMPORT_CHARS);

  // 1) Report lines: "Mon D[, YYYY] - (Mon D[, YYYY] | Today)  N Days"
  const report = new RegExp(
    `${MON}\\s+(\\d{1,2})(?:,\\s*(\\d{4}))?\\s*[-–—]\\s*(?:today|${MON}\\s+\\d{1,2}(?:,\\s*\\d{4})?)\\s+(\\d{1,2})\\s*days?`,
    'gi',
  );
  const hits = [...text.matchAll(report)];
  if (hits.length) {
    const [ty, tm, td] = today.split('-').map(Number);
    let year = ty;
    let prev: ISODate | null = null;
    const list: ImportedPeriod[] = [];
    let skipped = 0;
    for (const h of hits) {
      const m0 = monthIndex(h[1]);
      const d = +h[2];
      if (h[3]) year = +h[3];
      else if (prev === null) year = m0 + 1 > tm || (m0 + 1 === tm && d > td) ? ty - 1 : ty;
      let date = iso(year, m0, d);
      // Newest first: an entry on or after the previous one belongs to the year before.
      if (!h[3] && date && prev && date >= prev) {
        year -= 1;
        date = iso(year, m0, d);
      }
      if (!date) {
        skipped++;
        continue;
      }
      list.push({ start: date, days: +h[4] });
      prev = date;
    }
    return finish(list, skipped, today, 'report');
  }

  // 2) Delimited lines: a date cell, then optionally the period length.
  const list: ImportedPeriod[] = [];
  let skipped = 0;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const cells = line.split(/[,;\t]/);
    // Month-name dates contain a comma ("Feb 12, 2026"): try joined neighbours too.
    let date: ISODate | null = null;
    let at = -1;
    for (let i = 0; i < cells.length && !date; i++) {
      date = parseDateCell(cells[i]) ?? (i + 1 < cells.length ? parseDateCell(`${cells[i]},${cells[i + 1]}`) : null);
      if (date) at = parseDateCell(cells[i]) ? i : i + 1;
    }
    if (!date) {
      // A header row is not an error.
      if (!/start|date|period/i.test(line)) skipped++;
      continue;
    }
    const days = cells.slice(at + 1).map((c) => c.trim()).find((c) => /^\d{1,2}$/.test(c));
    list.push({ start: date, ...(days !== undefined && { days: +days }) });
  }
  return finish(list, skipped, today, 'csv');
}

/** Averages to suggest: cycle length from the gaps between starts, period length from the given days. */
export function historyAverages(periods: ImportedPeriod[]): { cycleLength: number | null; periodLength: number | null } {
  const [cMin, cMax] = CYCLE_LIMITS.cycle;
  const [pMin, pMax] = CYCLE_LIMITS.period;
  const gaps: number[] = [];
  for (let i = 1; i < periods.length; i++) {
    const g = daysBetween(periods[i - 1].start, periods[i].start);
    if (g >= 15 && g <= 60) gaps.push(g); // a longer gap is a missed log, not a cycle
  }
  const days = periods.map((p) => p.days).filter((d): d is number => d !== undefined);
  const avg = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);
  return {
    cycleLength: gaps.length ? Math.min(cMax, Math.max(cMin, avg(gaps))) : null,
    periodLength: days.length ? Math.min(pMax, Math.max(pMin, avg(days))) : null,
  };
}
