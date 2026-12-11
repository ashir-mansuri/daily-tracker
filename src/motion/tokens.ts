import type { BezierDefinition, Transition } from 'motion/react';

/**
 * Motion tokens (motion-navigation baseline).
 * Motion takes seconds; CSS mirrors these as custom properties in index.css.
 */
export const duration = {
  micro: 0.12, // press states, toggles, checkbox ticks
  small: 0.2, // menus, chips, pill selection
  medium: 0.32, // dialogs, view transitions
  large: 0.48, // full-screen transitions (unused on repeat paths)
} as const;

/** Material 3 standard and emphasized curves. */
export const ease = {
  standard: [0.2, 0, 0, 1],
  decelerate: [0.05, 0.7, 0.1, 1], // entering
  accelerate: [0.3, 0, 0.8, 0.15], // leaving for good
} as const satisfies Record<string, BezierDefinition>;

/**
 * Springs by perceived duration + bounce. Springs carry velocity, so anything a
 * user can re-trigger mid-flight (tab indicator, pills, progress) retargets smoothly.
 */
export const spring = {
  snappy: { type: 'spring', visualDuration: 0.25, bounce: 0 },
  standard: { type: 'spring', visualDuration: 0.4, bounce: 0.1 },
  gesture: { type: 'spring', visualDuration: 0.5, bounce: 0.15 },
  playful: { type: 'spring', visualDuration: 0.5, bounce: 0.3 },
} as const satisfies Record<string, Transition>;

/** Press feedback shared by Motion buttons: acknowledges input in < 100 ms. */
export const press = {
  whileTap: { scale: 0.97 },
  transition: spring.snappy,
} as const;

/** Stagger capped so long lists never make the last item wait > ~200 ms. */
export const staggerDelay = (index: number, step = 0.03, cap = 6) => Math.min(index, cap) * step;
