import { RECIPES } from '../data/sample';
import type { AppData } from '../types';
import { validateAppData } from './validate';

/** Every key of AppData, each persisted (and backed up) as its own slice. */
export const SLICES = [
  'byDate',
  'routinesByDayType',
  'products',
  'groceryItems',
  'mealPlan',
  'bills',
  'weeklySpend',
  'events',
  'templates',
  'prefs',
  'recipes',
  'exercises',
  'splits',
  'trainingPlan',
  'workouts',
  'bodyProfile',
  'salahByDate',
  'salahSettings',
  'cycleData',
  'notificationRules',
  'nutritionEntries',
] as const satisfies readonly (keyof AppData)[];

export type SliceKey = (typeof SLICES)[number];

/**
 * Bring stored or imported data up to the current model and validate it.
 * Legacy (v1) data had no currency, gym or recipes: missing slices get defaults,
 * and bills/expenses without a currency are rupees. Everything else goes
 * through the field-level validators in lib/validate.ts.
 */
export function migrateWithReport(input: Partial<Record<SliceKey, unknown>>): { data: AppData; dropped: number } {
  const result = validateAppData(input);
  if (input.recipes === undefined) result.data.recipes = structuredClone(RECIPES);
  return result;
}

export const migrate = (input: Partial<Record<SliceKey, unknown>>): AppData => migrateWithReport(input).data;
