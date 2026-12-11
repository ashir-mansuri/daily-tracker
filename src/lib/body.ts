import { ACTIVITY_LEVELS, GOALS } from '../data/wellness';
import type { BodyProfile, FitnessGoal, HeightUnit, Tone, WeightUnit } from '../types';

/**
 * Body metrics from the profile. Everything is stored metric (cm, kg) and only
 * converted for display, so switching units never drifts the stored value.
 */

export const LB_PER_KG = 2.20462;
export const CM_PER_IN = 2.54;

export const round1 = (n: number) => Math.round(n * 10) / 10;

export function kgToUnit(kg: number, unit: WeightUnit): number {
  return round1(unit === 'kg' ? kg : kg * LB_PER_KG);
}
export function unitToKg(value: number, unit: WeightUnit): number {
  return Math.round((unit === 'kg' ? value : value / LB_PER_KG) * 100) / 100;
}

export function cmToFtIn(cm: number): { ft: number; inch: number } {
  const totalIn = Math.round(cm / CM_PER_IN);
  return { ft: Math.floor(totalIn / 12), inch: totalIn % 12 };
}
export const ftInToCm = (ft: number, inch: number) => round1((ft * 12 + inch) * CM_PER_IN);

/** Tape measurements follow the height unit: cm, or inches with ft/in. */
export const lengthToUnit = (cm: number, unit: HeightUnit) => round1(unit === 'cm' ? cm : cm / CM_PER_IN);
export const unitToCm = (value: number, unit: HeightUnit) => round1(unit === 'cm' ? value : value * CM_PER_IN);

export function formatHeight(cm: number, unit: HeightUnit): string {
  if (unit === 'cm') return `${Math.round(cm)} cm`;
  const { ft, inch } = cmToFtIn(cm);
  return `${ft}′ ${inch}″`;
}

export function bmi(p: BodyProfile): number | null {
  if (!p.heightCm || !p.weightKg) return null;
  const m = p.heightCm / 100;
  return round1(p.weightKg / (m * m));
}

/** WHO adult categories. */
export function bmiCategory(value: number): { label: string; tone: Tone } {
  if (value < 18.5) return { label: 'Underweight', tone: 'sky' };
  if (value < 25) return { label: 'Healthy range', tone: 'sage' };
  if (value < 30) return { label: 'Overweight', tone: 'sand' };
  return { label: 'Obese range', tone: 'rose' };
}

/** Mifflin–St Jeor resting energy, kcal/day. */
export function bmr(p: BodyProfile): number | null {
  if (!p.sex || !p.age || !p.heightCm || !p.weightKg) return null;
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  return base + (p.sex === 'male' ? 5 : -161);
}

/**
 * Daily calories: maintenance (BMR × activity) moved by the chosen goal
 * (−500 for fat loss, +250 for lean gain), never below a sensible floor.
 */
export function calorieTarget(p: BodyProfile): { kcal: number; maintenance: number; goal: FitnessGoal } | null {
  const base = bmr(p);
  if (base === null) return null;
  const factor = ACTIVITY_LEVELS.find((a) => a.id === p.activity)?.factor ?? 1.55;
  const maintenance = Math.round((base * factor) / 10) * 10;
  const delta = GOALS.find((g) => g.id === p.goal)?.kcalDelta ?? 0;
  const floor = p.sex === 'male' ? 1500 : 1200;
  const kcal = Math.max(floor, maintenance + delta);
  return { kcal: Math.round(kcal / 10) * 10, maintenance, goal: p.goal };
}

/**
 * Daily protein in grams: g/kg for the goal (1.6 maintain, 2.0 fat loss,
 * 1.8 lean gain; 1.2 when sedentary and maintaining), per kg of the goal
 * weight when losing toward one, otherwise of current weight.
 */
export function proteinTarget(p: BodyProfile): number | null {
  if (!p.weightKg) return null;
  const perKg = p.goal === 'maintain' && p.activity === 'sedentary' ? 1.2 : (GOALS.find((g) => g.id === p.goal)?.proteinPerKg ?? 1.6);
  const ref = p.goal === 'fat-loss' && p.goalWeightKg && p.goalWeightKg < p.weightKg ? p.goalWeightKg : p.weightKg;
  return Math.round((ref * perKg) / 5) * 5;
}

/** About 35 ml per kg, plus extra for activity; rounded to 50 ml. 250 ml glasses. */
export function hydration(p: BodyProfile): { ml: number; glasses: number } | null {
  if (!p.weightKg) return null;
  const extra = ACTIVITY_LEVELS.find((a) => a.id === p.activity)?.extraWaterMl ?? 0;
  const ml = Math.round((p.weightKg * 35 + extra) / 50) * 50;
  return { ml, glasses: Math.round(ml / 250) };
}

/** The targets in use: your own number when set, otherwise the calculated one. */
export function dailyTargets(p: BodyProfile): {
  kcal: number | null;
  protein: number | null;
  waterMl: number | null;
  custom: { kcal: boolean; protein: boolean; waterMl: boolean };
} {
  const calc = { kcal: calorieTarget(p)?.kcal ?? null, protein: proteinTarget(p), waterMl: hydration(p)?.ml ?? null };
  return {
    kcal: p.targets.kcal ?? calc.kcal,
    protein: p.targets.protein ?? calc.protein,
    waterMl: p.targets.waterMl ?? calc.waterMl,
    custom: { kcal: p.targets.kcal !== undefined, protein: p.targets.protein !== undefined, waterMl: p.targets.waterMl !== undefined },
  };
}

export function waistToHip(p: BodyProfile): number | null {
  const { waistCm, hipsCm } = p.measurements;
  return waistCm && hipsCm ? Math.round((waistCm / hipsCm) * 100) / 100 : null;
}
