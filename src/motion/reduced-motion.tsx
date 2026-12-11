import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { MotionConfig } from 'motion/react';

/**
 * One source of truth for reduced motion: the OS setting OR the in-app toggle.
 *
 * - Motion components get it through <MotionConfig reducedMotion>, which turns
 *   off transform and layout animations but keeps opacity and colour, so state
 *   changes are still visible (a fade, never a loss of feedback).
 * - Imperative code reads it with useReduceMotion().
 * - CSS reads :root[data-reduce-motion='true'].
 */
const QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}
const getSnapshot = () => window.matchMedia(QUERY).matches;
const getServerSnapshot = () => false;

const ReduceMotionContext = createContext(false);

export function ReduceMotionProvider({ force = false, children }: { force?: boolean; children: ReactNode }) {
  const system = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const reduce = force || system;

  useEffect(() => {
    document.documentElement.dataset.reduceMotion = String(reduce);
  }, [reduce]);

  return (
    <ReduceMotionContext.Provider value={reduce}>
      <MotionConfig reducedMotion={reduce ? 'always' : 'never'}>{children}</MotionConfig>
    </ReduceMotionContext.Provider>
  );
}

export function useReduceMotion(): boolean {
  return useContext(ReduceMotionContext);
}

/** The OS setting alone, for showing users what their device asks for. */
export function useSystemReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
