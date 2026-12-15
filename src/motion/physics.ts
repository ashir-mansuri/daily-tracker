/**
 * Gesture physics helpers (Phase 1: rubber banding, fling).
 * Pure functions: no DOM, no React, easy to unit test.
 */

/**
 * Apple-style rubber band.
 * @param overshoot raw finger distance past the edge (px, >= 0)
 * @param dimension container size along the drag axis (px)
 * @param c resistance constant; 0.55 matches iOS
 * @returns the rendered offset past the edge, which approaches `dimension`
 */
export function rubberband(overshoot: number, dimension: number, c = 0.55): number {
  return (1 - 1 / ((overshoot * c) / dimension + 1)) * dimension;
}

/** Clamp to [min, max], with rubber-band resistance outside the range. */
export function rubberbandClamp(value: number, min: number, max: number, dimension: number): number {
  if (value < min) return min - rubberband(min - value, dimension);
  if (value > max) return max + rubberband(value - max, dimension);
  return value;
}

/**
 * Where a fling would come to rest (WWDC 2018 "Designing Fluid Interfaces").
 * @param velocity px per second at release
 * @param rate per-millisecond deceleration; 0.998 = UIScrollView normal, 0.99 = fast
 * @returns distance travelled from the release point, in px
 */
export function project(velocity: number, rate = 0.998): number {
  return ((velocity / 1000) * rate) / (1 - rate);
}

/** The snap point closest to `value`. */
export function nearest(value: number, points: readonly number[]): number {
  return points.reduce((best, p) => (Math.abs(p - value) < Math.abs(best - value) ? p : best));
}

/**
 * Release-velocity estimate from the last ~100 ms of samples.
 * A single last delta is noisy; a window is steadier. Swap in least squares
 * if you need more precision.
 */
export class VelocityTracker {
  private samples: { t: number; value: number }[] = [];

  constructor(
    private readonly windowMs = 100,
    private readonly staleMs = 50,
  ) {}

  add(value: number, timeStamp: number): void {
    this.samples.push({ t: timeStamp, value });
    const cutoff = timeStamp - this.windowMs;
    while (this.samples.length > 2 && this.samples[0].t < cutoff) this.samples.shift();
  }

  /** px per second. Zero if the finger rested before lifting. */
  velocity(releaseTime: number): number {
    const first = this.samples.at(0);
    const last = this.samples.at(-1);
    if (!first || !last || first === last) return 0;
    if (releaseTime - last.t > this.staleMs) return 0;
    const dt = last.t - first.t;
    return dt > 0 ? ((last.value - first.value) / dt) * 1000 : 0;
  }
}
