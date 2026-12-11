import type { Exercise, ISODate, SplitTemplate, WorkoutSession } from '../types';
import { addDays, fromISO, weekdayIndex } from '../lib/date';
import { sessionFromSplit } from '../lib/gym';

/** A starter library across every exercise type. Users can add their own. */
export const EXERCISES: Exercise[] = [
  // Chest
  { id: 'ex-bench', name: 'Barbell bench press', kind: 'strength', muscle: 'Chest', weighted: true, equipment: 'Barbell' },
  { id: 'ex-incline-db', name: 'Incline dumbbell press', kind: 'strength', muscle: 'Chest', weighted: true, equipment: 'Dumbbells' },
  { id: 'ex-cable-fly', name: 'Cable fly', kind: 'strength', muscle: 'Chest', weighted: true, equipment: 'Cable' },
  { id: 'ex-pushup', name: 'Push-up', kind: 'strength', muscle: 'Chest', weighted: false, equipment: 'Bodyweight' },
  // Back
  { id: 'ex-deadlift', name: 'Deadlift', kind: 'strength', muscle: 'Back', weighted: true, equipment: 'Barbell' },
  { id: 'ex-row', name: 'Barbell row', kind: 'strength', muscle: 'Back', weighted: true, equipment: 'Barbell' },
  { id: 'ex-pulldown', name: 'Lat pulldown', kind: 'strength', muscle: 'Back', weighted: true, equipment: 'Cable' },
  { id: 'ex-pullup', name: 'Pull-up', kind: 'strength', muscle: 'Back', weighted: false, equipment: 'Bodyweight' },
  { id: 'ex-cable-row', name: 'Seated cable row', kind: 'strength', muscle: 'Back', weighted: true, equipment: 'Cable' },
  // Shoulders
  { id: 'ex-ohp', name: 'Overhead press', kind: 'strength', muscle: 'Shoulders', weighted: true, equipment: 'Barbell' },
  { id: 'ex-lateral', name: 'Lateral raise', kind: 'strength', muscle: 'Shoulders', weighted: true, equipment: 'Dumbbells' },
  { id: 'ex-face-pull', name: 'Face pull', kind: 'strength', muscle: 'Shoulders', weighted: true, equipment: 'Cable' },
  { id: 'ex-rear-delt', name: 'Rear delt fly', kind: 'strength', muscle: 'Shoulders', weighted: true, equipment: 'Dumbbells' },
  // Arms
  { id: 'ex-curl', name: 'Barbell curl', kind: 'strength', muscle: 'Arms', weighted: true, equipment: 'Barbell' },
  { id: 'ex-hammer', name: 'Hammer curl', kind: 'strength', muscle: 'Arms', weighted: true, equipment: 'Dumbbells' },
  { id: 'ex-pushdown', name: 'Triceps pushdown', kind: 'strength', muscle: 'Arms', weighted: true, equipment: 'Cable' },
  { id: 'ex-oh-ext', name: 'Overhead triceps extension', kind: 'strength', muscle: 'Arms', weighted: true, equipment: 'Cable' },
  // Legs & glutes
  { id: 'ex-squat', name: 'Back squat', kind: 'strength', muscle: 'Legs', weighted: true, equipment: 'Barbell' },
  { id: 'ex-rdl', name: 'Romanian deadlift', kind: 'strength', muscle: 'Legs', weighted: true, equipment: 'Barbell' },
  { id: 'ex-leg-press', name: 'Leg press', kind: 'strength', muscle: 'Legs', weighted: true, equipment: 'Machine' },
  { id: 'ex-lunge', name: 'Walking lunge', kind: 'strength', muscle: 'Legs', weighted: true, equipment: 'Dumbbells' },
  { id: 'ex-leg-curl', name: 'Leg curl', kind: 'strength', muscle: 'Legs', weighted: true, equipment: 'Machine' },
  { id: 'ex-calf', name: 'Standing calf raise', kind: 'strength', muscle: 'Legs', weighted: true, equipment: 'Machine' },
  { id: 'ex-hip-thrust', name: 'Hip thrust', kind: 'strength', muscle: 'Glutes', weighted: true, equipment: 'Barbell' },
  // Core
  { id: 'ex-knee-raise', name: 'Hanging knee raise', kind: 'strength', muscle: 'Core', weighted: false, equipment: 'Bar' },
  { id: 'ex-cable-crunch', name: 'Cable crunch', kind: 'strength', muscle: 'Core', weighted: true, equipment: 'Cable' },
  { id: 'ex-plank', name: 'Plank', kind: 'mobility', muscle: 'Core', equipment: 'Bodyweight' },
  { id: 'ex-side-plank', name: 'Side plank', kind: 'mobility', muscle: 'Core', equipment: 'Bodyweight' },
  { id: 'ex-dead-bug', name: 'Dead bug', kind: 'mobility', muscle: 'Core', equipment: 'Bodyweight' },
  // Cardio & conditioning
  { id: 'ex-treadmill', name: 'Treadmill run', kind: 'cardio', muscle: 'Cardio', equipment: 'Treadmill' },
  { id: 'ex-row-erg', name: 'Rowing machine', kind: 'cardio', muscle: 'Cardio', equipment: 'Rower' },
  { id: 'ex-bike', name: 'Stationary bike', kind: 'cardio', muscle: 'Cardio', equipment: 'Bike' },
  { id: 'ex-stairs', name: 'Stair climber', kind: 'cardio', muscle: 'Cardio', equipment: 'Machine' },
  { id: 'ex-jump-rope', name: 'Jump rope intervals', kind: 'cardio', muscle: 'Cardio', equipment: 'Rope' },
  { id: 'ex-bike-sprints', name: 'Bike sprints (HIIT)', kind: 'cardio', muscle: 'Cardio', equipment: 'Bike' },
  // Mobility
  { id: 'ex-wgs', name: "World's greatest stretch", kind: 'mobility', muscle: 'Mobility' },
  { id: 'ex-hip-flexor', name: 'Hip flexor stretch', kind: 'mobility', muscle: 'Mobility' },
  { id: 'ex-pigeon', name: 'Pigeon pose', kind: 'mobility', muscle: 'Mobility' },
  { id: 'ex-cat-cow', name: 'Cat-cow', kind: 'mobility', muscle: 'Mobility' },
  { id: 'ex-thoracic', name: 'Thoracic rotations', kind: 'mobility', muscle: 'Mobility' },
  { id: 'ex-down-dog', name: 'Downward dog hold', kind: 'mobility', muscle: 'Mobility' },
];

const it = (id: string, exerciseId: string, extra: Omit<SplitTemplate['items'][number], 'id' | 'exerciseId'>) => ({
  id,
  exerciseId,
  ...extra,
});

export const SPLITS: SplitTemplate[] = [
  {
    id: 'split-push',
    name: 'Push',
    focus: 'Chest, shoulders, triceps',
    tone: 'rose',
    items: [
      it('pu-1', 'ex-bench', { sets: 4, reps: '6–8', restSec: 150 }),
      it('pu-2', 'ex-incline-db', { sets: 3, reps: '8–10', restSec: 120 }),
      it('pu-3', 'ex-ohp', { sets: 3, reps: '8', restSec: 120 }),
      it('pu-4', 'ex-lateral', { sets: 3, reps: '12–15', restSec: 60 }),
      it('pu-5', 'ex-pushdown', { sets: 3, reps: '10–12', restSec: 60 }),
      it('pu-6', 'ex-cable-fly', { sets: 2, reps: '12–15', restSec: 60 }),
    ],
  },
  {
    id: 'split-pull',
    name: 'Pull',
    focus: 'Back, rear delts, biceps',
    tone: 'sky',
    items: [
      it('pl-1', 'ex-row', { sets: 4, reps: '6–8', restSec: 150 }),
      it('pl-2', 'ex-pulldown', { sets: 3, reps: '8–10', restSec: 90 }),
      it('pl-3', 'ex-cable-row', { sets: 3, reps: '10–12', restSec: 90 }),
      it('pl-4', 'ex-face-pull', { sets: 3, reps: '15', restSec: 60 }),
      it('pl-5', 'ex-curl', { sets: 3, reps: '8–10', restSec: 60 }),
      it('pl-6', 'ex-hammer', { sets: 2, reps: '10–12', restSec: 60 }),
    ],
  },
  {
    id: 'split-legs',
    name: 'Legs',
    focus: 'Quads, hamstrings, calves',
    tone: 'sand',
    items: [
      it('lg-1', 'ex-squat', { sets: 4, reps: '5–6', restSec: 180 }),
      it('lg-2', 'ex-rdl', { sets: 3, reps: '8', restSec: 150 }),
      it('lg-3', 'ex-leg-press', { sets: 3, reps: '10', restSec: 120 }),
      it('lg-4', 'ex-lunge', { sets: 2, reps: '10 / leg', restSec: 90 }),
      it('lg-5', 'ex-leg-curl', { sets: 3, reps: '12', restSec: 60 }),
      it('lg-6', 'ex-calf', { sets: 3, reps: '12–15', restSec: 60 }),
    ],
  },
  {
    id: 'split-upper',
    name: 'Upper',
    focus: 'Push + pull, horizontal and vertical',
    tone: 'lilac',
    items: [
      it('up-1', 'ex-bench', { sets: 3, reps: '6–8', restSec: 150 }),
      it('up-2', 'ex-row', { sets: 3, reps: '8', restSec: 120 }),
      it('up-3', 'ex-ohp', { sets: 3, reps: '8', restSec: 120 }),
      it('up-4', 'ex-pullup', { sets: 3, reps: '6–10', restSec: 120 }),
      it('up-5', 'ex-curl', { sets: 2, reps: '10', restSec: 60 }),
      it('up-6', 'ex-pushdown', { sets: 2, reps: '12', restSec: 60 }),
    ],
  },
  {
    id: 'split-lower',
    name: 'Lower',
    focus: 'Squat, hinge, glutes, core',
    tone: 'sage',
    items: [
      it('lo-1', 'ex-squat', { sets: 3, reps: '6', restSec: 180 }),
      it('lo-2', 'ex-rdl', { sets: 3, reps: '8', restSec: 150 }),
      it('lo-3', 'ex-hip-thrust', { sets: 3, reps: '10', restSec: 120 }),
      it('lo-4', 'ex-leg-curl', { sets: 2, reps: '12', restSec: 60 }),
      it('lo-5', 'ex-calf', { sets: 3, reps: '15', restSec: 60 }),
      it('lo-6', 'ex-plank', { rounds: 3, holdSec: 45, restSec: 30 }),
    ],
  },
  {
    id: 'split-full',
    name: 'Full Body',
    focus: 'One session, every pattern',
    tone: 'stone',
    items: [
      it('fb-1', 'ex-squat', { sets: 3, reps: '8', restSec: 150 }),
      it('fb-2', 'ex-bench', { sets: 3, reps: '8', restSec: 120 }),
      it('fb-3', 'ex-row', { sets: 3, reps: '10', restSec: 90 }),
      it('fb-4', 'ex-hip-thrust', { sets: 2, reps: '12', restSec: 90 }),
      it('fb-5', 'ex-plank', { rounds: 3, holdSec: 40, restSec: 30 }),
    ],
  },
  {
    id: 'split-cardio',
    name: 'Cardio & Mobility',
    focus: 'Zone 2, intervals, stretching',
    tone: 'sky',
    items: [
      it('cm-1', 'ex-treadmill', { durationMin: 25, restSec: 60 }),
      it('cm-2', 'ex-jump-rope', { interval: { workSec: 40, restSec: 20, rounds: 8 }, restSec: 60 }),
      it('cm-3', 'ex-wgs', { rounds: 2, restSec: 20 }),
      it('cm-4', 'ex-hip-flexor', { rounds: 3, holdSec: 30, restSec: 15 }),
      it('cm-5', 'ex-pigeon', { rounds: 2, holdSec: 45, restSec: 15 }),
      it('cm-6', 'ex-cat-cow', { rounds: 2, restSec: 15 }),
    ],
  },
];

/** Mon Push · Tue Pull · Wed Legs · Thu Cardio & Mobility · Fri Upper · Sat Lower · Sun rest */
export const TRAINING_PLAN: (string | null)[] = [
  'split-push',
  'split-pull',
  'split-legs',
  'split-cardio',
  'split-upper',
  'split-lower',
  null,
];

/** Working loads (kg) for the sample history; older sessions run a little lighter. */
const BASE_LOAD: Record<string, number> = {
  'ex-bench': 62.5,
  'ex-incline-db': 22,
  'ex-ohp': 40,
  'ex-lateral': 8,
  'ex-pushdown': 25,
  'ex-cable-fly': 12.5,
  'ex-row': 55,
  'ex-pulldown': 50,
  'ex-cable-row': 50,
  'ex-face-pull': 20,
  'ex-curl': 27.5,
  'ex-hammer': 12,
  'ex-squat': 85,
  'ex-rdl': 72.5,
  'ex-leg-press': 140,
  'ex-lunge': 16,
  'ex-leg-curl': 35,
  'ex-calf': 60,
  'ex-hip-thrust': 90,
};

/** Completed sample sessions for the last two weeks of the plan (none today). */
export function sampleWorkouts(today: ISODate): Record<ISODate, WorkoutSession> {
  const out: Record<ISODate, WorkoutSession> = {};
  const byId = new Map(EXERCISES.map((e) => [e.id, e]));
  for (let back = 13; back >= 1; back--) {
    const date = addDays(today, -back);
    const splitId = TRAINING_PLAN[weekdayIndex(date)];
    const split = SPLITS.find((s) => s.id === splitId);
    if (!split) continue;
    if (back === 9) continue; // one missed session, as in real life
    const older = back > 6 ? 2.5 : 0;
    const session = sessionFromSplit(split, byId, () => null);
    session.completed = true;
    const start = fromISO(date);
    start.setHours(7, 0, 0, 0);
    session.startedAt = start.getTime();
    session.finishedAt = start.getTime() + (50 + (back % 4) * 5) * 60_000;
    for (const e of session.entries) {
      const ex = byId.get(e.exerciseId);
      e.done = true;
      if (ex?.kind === 'strength') {
        const low = parseInt(e.targetReps ?? '8', 10) || 8;
        e.sets = e.sets.map((s, i) => ({
          ...s,
          reps: low + (i === 0 ? 1 : 0) - (back % 3 === 0 && i === e.sets.length - 1 ? 1 : 0),
          loadKg: ex.weighted === false ? null : Math.max(0, (BASE_LOAD[ex.id] ?? 20) - older),
          done: true,
        }));
      } else if (ex?.kind === 'cardio') {
        e.durationMin = e.interval ? Math.round((e.interval.rounds * (e.interval.workSec + e.interval.restSec)) / 60) : 25;
        e.distanceKm = e.interval ? null : 4.1 + (back % 3) * 0.2;
        e.calories = e.interval ? 120 : 280 + (back % 3) * 15;
      } else {
        e.roundsDone = e.rounds ?? 2;
      }
    }
    session.notes = back === 3 ? 'Shoulder felt tight on overhead press; kept it at 40.' : '';
    out[date] = session;
  }
  return out;
}
