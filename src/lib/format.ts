import { extendTailwindMerge } from 'tailwind-merge';

/** Teach the merger our custom shadow tokens (shadow-card, shadow-pop). */
const twMerge = extendTailwindMerge({ extend: { theme: { shadow: ['card', 'pop'] } } });

/* Money formatting lives in lib/currency.ts (multi-currency aware). */

export const pct = (done: number, total: number) => (total === 0 ? 0 : Math.round((done / total) * 100));

export function newId(prefix = ''): string {
  const raw =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return prefix ? `${prefix}-${raw}` : raw;
}

/**
 * Join class names; later Tailwind utilities win over conflicting earlier ones
 * (so a `className` prop can override a component's `w-full`, `h-10`, `bg-white`…).
 */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return twMerge(parts.filter(Boolean).join(' '));
}
