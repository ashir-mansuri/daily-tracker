import { MEAL_SLOTS } from '../config';
import type { AppData, HealthLog, ISODate, MealSlot, NutritionEntry } from '../types';
import { addDays, weekdayIndex } from './date';

export interface Totals {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export function totals(entries: NutritionEntry[] | undefined): Totals {
  const t: Totals = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  for (const e of entries ?? []) {
    t.kcal += e.kcal;
    t.protein += e.protein;
    t.carbs += e.carbs ?? 0;
    t.fat += e.fat ?? 0;
    t.fiber += e.fiber ?? 0;
  }
  return { kcal: Math.round(t.kcal), protein: Math.round(t.protein), carbs: Math.round(t.carbs), fat: Math.round(t.fat), fiber: Math.round(t.fiber) };
}

/** Meal slot to suggest for a new entry from the time of day. */
export function slotForHour(hour: number): MealSlot {
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 18) return 'snack';
  return 'dinner';
}

export const foodKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ');

export type Macros = Pick<NutritionEntry, 'kcal' | 'protein' | 'carbs' | 'fat' | 'fiber'>;

/** The macros you last logged for each food name, so a repeat is one tap. */
export function knownFoods(data: AppData): Map<string, Macros & { name: string; slot: MealSlot }> {
  const out = new Map<string, Macros & { name: string; slot: MealSlot }>();
  const days = Object.keys(data.nutritionEntries).sort((a, b) => b.localeCompare(a)).slice(0, 120);
  for (const d of days) {
    const list = data.nutritionEntries[d];
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      const k = foodKey(e.name);
      if (!out.has(k)) out.set(k, { name: e.name, slot: e.slot, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, fiber: e.fiber });
    }
  }
  return out;
}

export interface Suggestion {
  name: string;
  slot: MealSlot;
  macros: Macros | null;
  source: 'plan' | 'recent';
}

/**
 * One-tap pre-fills: this day's planned dishes (Groceries & Meal Plan) not yet
 * logged, with macros when you've logged that dish before, then recent foods.
 */
export function suggestions(data: AppData, date: ISODate, limit = 8): Suggestion[] {
  const known = knownFoods(data);
  const logged = new Set((data.nutritionEntries[date] ?? []).map((e) => foodKey(e.name)));
  const out: Suggestion[] = [];
  const plan = data.mealPlan[weekdayIndex(date)];
  if (plan) {
    for (const s of MEAL_SLOTS) {
      const name = plan[s.id]?.trim();
      if (!name || logged.has(foodKey(name))) continue;
      const k = known.get(foodKey(name));
      out.push({ name, slot: s.id, macros: k ?? null, source: 'plan' });
    }
  }
  for (const [k, v] of known) {
    if (out.length >= limit) break;
    if (logged.has(k) || out.some((o) => foodKey(o.name) === k)) continue;
    out.push({ name: v.name, slot: v.slot, macros: v, source: 'recent' });
  }
  return out.slice(0, limit);
}

/** The seven days ending at `date`, oldest first, for trend strips. */
export function lastSevenDays(date: ISODate): ISODate[] {
  return Array.from({ length: 7 }, (_, i) => addDays(date, i - 6));
}

export function healthAverages(data: AppData, date: ISODate) {
  const days = lastSevenDays(date);
  const avg = (pick: (h: HealthLog) => number | undefined) => {
    const xs = days.map((d) => data.byDate[d]?.health).map((h) => (h ? pick(h) : undefined)).filter((n): n is number => n !== undefined);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  };
  const water = days.map((d) => data.byDate[d]?.water).filter((n): n is number => typeof n === 'number' && n > 0);
  return {
    sleepHours: avg((h) => h.sleepHours),
    sleepQuality: avg((h) => h.sleepQuality),
    readiness: avg((h) => h.readiness),
    stress: avg((h) => h.stress),
    soreness: avg((h) => h.soreness),
    restingHr: avg((h) => h.restingHr),
    steps: avg((h) => h.steps),
    water: water.length ? water.reduce((a, b) => a + b, 0) / water.length : null,
    kcal: (() => {
      const xs = days.map((d) => data.nutritionEntries[d]).filter((l): l is NutritionEntry[] => Boolean(l?.length)).map((l) => totals(l).kcal);
      return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
    })(),
    protein: (() => {
      const xs = days.map((d) => data.nutritionEntries[d]).filter((l): l is NutritionEntry[] => Boolean(l?.length)).map((l) => totals(l).protein);
      return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
    })(),
  };
}
