/**
 * Navigation gesture helpers: axis lock, gesture arbitration, scroll-end,
 * haptics and small interpolation utilities.
 * Used by the navigation recipes (N1-N10). DOM-aware but React-free.
 */

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Linear interpolation: t = 0 gives a, t = 1 gives b. */
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Where `v` sits between `from` and `to`, clamped to 0..1. */
export const progress = (v: number, from: number, to: number) => (to === from ? 1 : clamp((v - from) / (to - from), 0, 1));

/**
 * Decide the drag axis once the pointer has moved past the touch slop.
 * Returns null until then. Horizontal wins only when it clearly dominates
 * (|dx| > |dy| * bias), so diagonal thumbs keep scrolling the page.
 */
export function lockAxis(dx: number, dy: number, slop = 10, bias = 1.2): 'x' | 'y' | null {
  if (Math.hypot(dx, dy) < slop) return null;
  return Math.abs(dx) > Math.abs(dy) * bias ? 'x' : 'y';
}

/** Elements that own horizontal drags themselves: text fields, sliders, opt-outs. */
const OWNS_DRAG = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], [data-gesture-ignore]';

/**
 * Should a full-screen horizontal gesture (swipe back, drawer) yield to
 * something under the finger? True when the target is a text field or slider,
 * opts out with data-gesture-ignore, or sits in a horizontal scroller that can
 * still scroll in the direction of the swipe.
 *
 * @param direction +1 for a rightward swipe (content would scroll left), -1 for leftward
 */
export function shouldYieldHorizontal(target: EventTarget | null, boundary: Element, direction: 1 | -1): boolean {
  let el = target instanceof Element ? target : null;
  if (el?.closest(OWNS_DRAG)) return true;
  while (el && el !== boundary) {
    if (el instanceof HTMLElement && el.scrollWidth > el.clientWidth + 1) {
      const overflow = getComputedStyle(el).overflowX;
      if (overflow === 'auto' || overflow === 'scroll') {
        // Normalize RTL, where scrollLeft runs from 0 to negative values.
        const rtl = getComputedStyle(el).direction === 'rtl';
        const left = rtl ? -el.scrollLeft : el.scrollLeft;
        const max = el.scrollWidth - el.clientWidth;
        const canScrollTowardStart = rtl ? left < max - 1 : left > 1;
        const canScrollTowardEnd = rtl ? left > 1 : left < max - 1;
        if (direction === 1 ? canScrollTowardStart : canScrollTowardEnd) return true;
      }
    }
    el = el.parentElement;
  }
  return false;
}

/**
 * Call `onEnd` when scrolling settles. Uses the native `scrollend` event where
 * it exists, and a debounce (no scroll events for `idleMs`) elsewhere.
 * Returns a cleanup function.
 */
export function onScrollEnd(target: HTMLElement | Window, onEnd: () => void, idleMs = 120): () => void {
  if ('onscrollend' in window) {
    target.addEventListener('scrollend', onEnd);
    return () => target.removeEventListener('scrollend', onEnd);
  }
  let timer = 0;
  const onScroll = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(onEnd, idleMs);
  };
  target.addEventListener('scroll', onScroll, { passive: true });
  return () => {
    window.clearTimeout(timer);
    target.removeEventListener('scroll', onScroll);
  };
}

/**
 * Hide-on-scroll-down, show-on-scroll-up with hysteresis, for bars that tuck
 * away (N1) or minimize (N2). Feed it every scroll offset; it answers
 * true (hide), false (show) or null (no change). Small jitters, direction
 * flips and rubber-band overscroll at either end are ignored.
 */
export class DirectionLatch {
  private last = 0;
  private travel = 0;

  constructor(
    private readonly hideAfter = 24, // px of continuous downward scroll before hiding
    private readonly showAfter = 12, // px of upward scroll before showing again
    private readonly topZone = 0, // always shown within this distance of the top
  ) {}

  update(y: number, max: number): boolean | null {
    const dy = y - this.last;
    this.last = y;
    if (y < 0 || y > max) return null; // iOS bounce past either end
    if (y <= this.topZone) {
      this.travel = 0;
      return false;
    }
    if (dy === 0) return null;
    if (Math.sign(dy) !== Math.sign(this.travel)) this.travel = 0; // direction flip restarts the count
    this.travel += dy;
    if (this.travel >= this.hideAfter) return true;
    if (this.travel <= -this.showAfter) return false;
    return null;
  }
}

export type HapticKind = 'selection' | 'impact' | 'success';

const PATTERNS: Record<HapticKind, number | number[]> = {
  selection: 8, // a tick: tab change, detent crossed
  impact: 14, // long-press recognized, drawer latched
  success: [10, 40, 16],
};

/**
 * Best-effort haptic tick. The web only has navigator.vibrate (Android Chrome
 * and Firefox; not iOS Safari), so never let a haptic carry meaning on its own.
 * Native apps: UIImpactFeedbackGenerator / UISelectionFeedbackGenerator on iOS,
 * HapticFeedbackConstants.LONG_PRESS / CLOCK_TICK or Compose LocalHapticFeedback on Android.
 */
export function haptic(kind: HapticKind = 'selection'): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(PATTERNS[kind]);
  } catch {
    // Some browsers throw until the page has had a user gesture; ignore.
  }
}
