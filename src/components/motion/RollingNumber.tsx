/**
 * Rolling number (odometer), adapted from the motion-recipes RollingNumber recipe.
 * - Locale-correct via Intl.NumberFormat#formatToParts (₹1,24,900 groups correctly).
 * - Direction-true: digits roll the way the value moved, staggered right→left like a carry.
 * - Interruptible: a new value mid-roll retargets from the current position.
 * - Screen readers get the final text once (visually hidden span), never the strips.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type AnimationPlaybackControls } from 'motion/react';
import { LOCALE } from '../../lib/date';
import { ease } from '../../motion/tokens';
import { useReduceMotion } from '../../motion/reduced-motion';

const CELL = 1.15; // em; must match --rn-cell in index.css
const STRIP = Array.from({ length: 30 }, (_, i) => i % 10);
const ROLL = { duration: 0.55, ease: ease.decelerate };
const STAGGER = 0.025;

type Token = { key: string; kind: 'digit'; digit: number; rank: number } | { key: string; kind: 'symbol'; text: string };

export function RollingNumber({
  value,
  format,
  locale = LOCALE,
  className,
}: {
  value: number;
  /** Pass a stable object (module constant or useMemo). */
  format?: Intl.NumberFormatOptions;
  /** Grouping and symbol placement follow the currency's home locale. */
  locale?: string;
  className?: string;
}) {
  const formatter = useMemo(() => new Intl.NumberFormat(locale, { ...format, numberingSystem: 'latn' }), [format, locale]);
  const parts = formatter.formatToParts(value);
  const text = parts.map((p) => p.value).join('');
  const tokens = tokenize(parts);
  const direction = useDirection(value);
  const reduce = useReduceMotion();
  const resize = { duration: reduce ? 0 : 0.3, ease: ease.standard };

  return (
    <span className={`rn ${className ?? ''}`}>
      <span className="sr-only-text">{text}</span>
      <span className="rn-visual" aria-hidden="true">
        <AnimatePresence initial={false}>
          {tokens.map((t) => (
            <motion.span
              key={t.key}
              className={t.kind === 'digit' ? 'rn-col' : 'rn-sym'}
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 'auto', opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={resize}
            >
              {t.kind === 'digit' ? (
                <DigitStrip digit={t.digit} direction={direction} delay={t.rank * STAGGER} reduce={reduce} />
              ) : (
                t.text
              )}
            </motion.span>
          ))}
        </AnimatePresence>
      </span>
    </span>
  );
}

function DigitStrip({ digit, direction, delay, reduce }: { digit: number; direction: 1 | -1; delay: number; reduce: boolean }) {
  const pos = useMotionValue(10 + digit);
  const y = useTransform(pos, (p) => `${-p * CELL}em`);
  const controls = useRef<AnimationPlaybackControls | null>(null);

  useEffect(() => {
    controls.current?.stop();
    const from = wrap(pos.get());
    pos.set(from);
    if (reduce) {
      pos.set(10 + digit);
      return;
    }
    let steps = direction === 1 ? mod(digit - from, 10) : -mod(from - digit, 10);
    if (Math.abs(steps) > 9.5) steps -= 10 * Math.sign(steps);
    if (Math.abs(steps) < 0.001) return;
    const target = from + steps;
    controls.current = animate(pos, target, { ...ROLL, delay, onComplete: () => pos.set(wrap(target)) });
    return () => controls.current?.stop();
  }, [digit, direction, delay, reduce, pos]);

  return (
    <>
      <span className="rn-ghost">0</span>
      <motion.span className="rn-strip" style={{ y }}>
        {STRIP.map((d, i) => (
          <span key={i} className="rn-cell">
            {d}
          </span>
        ))}
      </motion.span>
    </>
  );
}

function tokenize(parts: Intl.NumberFormatPart[]): Token[] {
  const intDigits = parts.filter((p) => p.type === 'integer').reduce((n, p) => n + p.value.length, 0);
  const tokens: Token[] = [];
  const seen: Record<string, number> = {};
  let ints = 0;
  let fracs = 0;
  for (const part of parts) {
    if (part.type === 'integer') {
      for (const ch of part.value) {
        const place = intDigits - 1 - ints++;
        tokens.push({ key: `i${place}`, kind: 'digit', digit: Number(ch), rank: 0 });
      }
    } else if (part.type === 'fraction') {
      for (const ch of part.value) tokens.push({ key: `f${fracs++}`, kind: 'digit', digit: Number(ch), rank: 0 });
    } else if (part.type === 'group') {
      tokens.push({ key: `g${intDigits - ints}`, kind: 'symbol', text: part.value });
    } else {
      seen[part.type] = (seen[part.type] ?? 0) + 1;
      tokens.push({ key: `${part.type}${seen[part.type]}`, kind: 'symbol', text: part.value });
    }
  }
  let rank = 0;
  for (let i = tokens.length - 1; i >= 0; i--) {
    const t = tokens[i];
    if (t.kind === 'digit') t.rank = rank++;
  }
  return tokens;
}

function useDirection(value: number): 1 | -1 {
  const [prev, setPrev] = useState(value);
  const [direction, setDirection] = useState<1 | -1>(1);
  if (value !== prev) {
    setPrev(value);
    setDirection(value > prev ? 1 : -1);
  }
  return direction;
}

const mod = (n: number, m: number) => ((n % m) + m) % m;
const wrap = (p: number) => mod(p, 10) + 10;
