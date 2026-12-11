import type {
  AppData,
  Exercise,
  ISODate,
  SplitTemplate,
  StrengthSet,
  WeightUnit,
  WorkoutEntry,
  WorkoutSession,
} from '../types';
import { weekdayIndex } from './date';
import { newId } from './format';

const LB_PER_KG = 2.20462;

/** Loads are stored in kg and shown in the user's unit. */
export function displayLoad(kg: number | null, unit: WeightUnit): string {
  if (kg == null) return '';
  const v = unit === 'kg' ? Math.round(kg * 2) / 2 : Math.round(kg * LB_PER_KG);
  return String(v);
}

export function formatLoad(kg: number | null, unit: WeightUnit): string {
  if (kg == null) return 'BW';
  return `${displayLoad(kg, unit)} ${unit === 'kg' ? 'kg' : 'lb'}`;
}

export function toKg(value: number, unit: WeightUnit): number {
  return unit === 'kg' ? value : Math.round((value / LB_PER_KG) * 100) / 100;
}

export function exerciseMap(data: AppData): Map<string, Exercise> {
  return new Map(data.exercises.map((e) => [e.id, e]));
}

/** Planned training for a date: override from the day log, else the weekly plan. */
export function trainingFor(data: AppData, date: ISODate): { split: SplitTemplate | null; isOverride: boolean } {
  const override = data.byDate[date]?.training;
  const id = override !== undefined ? override : (data.trainingPlan[weekdayIndex(date)] ?? null);
  return { split: data.splits.find((s) => s.id === id) ?? null, isOverride: override !== undefined };
}

const defaultRest = (kind: Exercise['kind']) => (kind === 'strength' ? 90 : kind === 'cardio' ? 60 : 30);

export function entryFor(exercise: Exercise, item?: SplitTemplate['items'][number], prefillKg: number | null = null): WorkoutEntry {
  const base: WorkoutEntry = {
    id: newId('we'),
    exerciseId: exercise.id,
    restSec: item?.restSec ?? defaultRest(exercise.kind),
    sets: [],
    done: false,
  };
  if (exercise.kind === 'strength') {
    const n = item?.sets ?? 3;
    base.targetReps = item?.reps ?? '8–10';
    base.sets = Array.from({ length: n }, () => newSet(exercise.weighted === false ? null : prefillKg));
  } else if (exercise.kind === 'cardio') {
    base.durationMin = item?.durationMin ?? null;
    base.distanceKm = null;
    base.calories = null;
    base.interval = item?.interval;
  } else {
    base.rounds = item?.rounds ?? 3;
    base.holdSec = item?.holdSec;
    base.roundsDone = 0;
  }
  return base;
}

export function newSet(loadKg: number | null = null): StrengthSet {
  return { id: newId('set'), reps: null, loadKg, done: false };
}

export function sessionFromSplit(
  split: SplitTemplate | null,
  exercises: Map<string, Exercise>,
  prefill: (exerciseId: string) => number | null,
): WorkoutSession {
  const entries = (split?.items ?? []).flatMap((item) => {
    const ex = exercises.get(item.exerciseId);
    return ex ? [entryFor(ex, item, prefill(ex.id))] : [];
  });
  return { splitId: split?.id ?? null, completed: false, entries, notes: '' };
}

/** Last working load used for an exercise before a date (prefills new sessions). */
export function lastLoad(data: AppData, exerciseId: string, before: ISODate): number | null {
  const dates = Object.keys(data.workouts)
    .filter((d) => d < before)
    .sort()
    .reverse();
  for (const d of dates) {
    for (const e of data.workouts[d].entries) {
      if (e.exerciseId !== exerciseId) continue;
      const done = e.sets.filter((s) => s.done && s.loadKg != null);
      if (done.length) return done[done.length - 1].loadKg;
    }
  }
  return null;
}

export interface Best {
  loadKg: number | null;
  reps: number;
  date: ISODate;
}

/** Heaviest completed set before `before` (most reps breaks ties; bodyweight compares reps). */
export function previousBest(data: AppData, exerciseId: string, before: ISODate): Best | null {
  let best: Best | null = null;
  for (const [date, session] of Object.entries(data.workouts)) {
    if (date >= before) continue;
    for (const e of session.entries) {
      if (e.exerciseId !== exerciseId) continue;
      for (const s of e.sets) {
        if (!s.done || s.reps == null) continue;
        const load = s.loadKg ?? -1;
        const bestLoad = best?.loadKg ?? -1;
        if (!best || load > bestLoad || (load === bestLoad && s.reps > best.reps)) {
          best = { loadKg: s.loadKg, reps: s.reps, date };
        }
      }
    }
  }
  return best;
}

export function sessionProgress(session: WorkoutSession | undefined, exercises: Map<string, Exercise>) {
  if (!session) return { done: 0, total: 0, pct: 0, volumeKg: 0 };
  let done = 0;
  let total = 0;
  let volumeKg = 0;
  for (const e of session.entries) {
    const kind = exercises.get(e.exerciseId)?.kind;
    if (kind === 'strength') {
      total += e.sets.length;
      for (const s of e.sets) {
        if (s.done) {
          done++;
          volumeKg += (s.loadKg ?? 0) * (s.reps ?? 0);
        }
      }
    } else {
      total++;
      if (e.done) done++;
    }
  }
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0, volumeKg };
}

/** Rough duration of a split: sets × (40 s work + rest), plus cardio/mobility time. */
export function estimateMinutes(split: SplitTemplate): number {
  let sec = 0;
  for (const item of split.items) {
    if (item.sets) sec += item.sets * (40 + (item.restSec ?? 90));
    else if (item.durationMin) sec += item.durationMin * 60;
    else if (item.interval) sec += item.interval.rounds * (item.interval.workSec + item.interval.restSec);
    else sec += (item.rounds ?? 2) * ((item.holdSec ?? 40) + (item.restSec ?? 20));
  }
  return Math.max(10, Math.round(sec / 300) * 5);
}

export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m % 60).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
