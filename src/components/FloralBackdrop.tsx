import { useLayoutEffect, useMemo, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ease, staggerDelay } from '../motion/tokens';
import { THEMES } from '../data/themes';
import type { AppData, ThemeMode } from '../types';

export type ResolvedTheme = Exclude<ThemeMode, 'auto'>;

/** Floral on 'auto' with a Female profile; Floral, Fuchsia and Classic when chosen outright. */
export function resolveTheme(data: AppData): ResolvedTheme {
  const t = data.prefs.theme;
  if (t === 'auto') return data.bodyProfile.sex === 'female' ? 'floral' : 'classic';
  return t;
}

/** Glass themes: deep colour canvas with frosted cards (styles keyed off <html data-glass>). */
export const isGlass = (t: ResolvedTheme) => THEMES.some((d) => d.id === t && d.glass);

/**
 * Applies the theme to <html> before paint (no flash on load) and keeps the
 * browser/status-bar colour in step. Canvas colour transitions are enabled
 * one frame later, so the first paint never animates.
 */
export function useThemeSync(theme: ResolvedTheme) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    if (isGlass(theme)) root.dataset.glass = '';
    else delete root.dataset.glass;
    const bar = THEMES.find((d) => d.id === theme)?.bar ?? '#FAF8F5';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bar);
  }, [theme]);
  useLayoutEffect(() => {
    const id = requestAnimationFrame(() => document.documentElement.classList.add('theme-ready'));
    return () => cancelAnimationFrame(id);
  }, []);
}

/* ---------- Motifs (viewBox -50 -50 100 100) ---------- */

type Palette = { petal: string; center: string; dot: string; leaf: string };

const PALETTES: Palette[] = [
  { petal: '#ffffff', center: '#f6d49c', dot: '#e7a96b', leaf: '#9db394' },
  { petal: '#fde4e1', center: '#f6d49c', dot: '#e7a96b', leaf: '#a9b89f' },
  { petal: '#f28b86', center: '#fde4e1', dot: '#f6d49c', leaf: '#9db394' },
  { petal: '#fff6f2', center: '#f28b86', dot: '#ffffff', leaf: '#b9c7a8' },
];

function Blossom({ p }: { p: Palette }) {
  return (
    <>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="0" cy="-22" rx="14" ry="22" fill={p.petal} transform={`rotate(${a})`} />
      ))}
      <circle r="9" fill={p.center} />
      <circle r="3.5" fill={p.dot} />
    </>
  );
}

function Daisy({ p }: { p: Palette }) {
  return (
    <>
      {Array.from({ length: 12 }, (_, i) => (
        <ellipse key={i} cx="0" cy="-25" rx="5.5" ry="19" fill={p.petal} transform={`rotate(${i * 30})`} />
      ))}
      <circle r="11" fill={p.center} />
    </>
  );
}

function Sprig({ p }: { p: Palette }) {
  const leaves = [
    { x: -1, y: 30, r: -48 },
    { x: 3, y: 14, r: 46 },
    { x: -2, y: -2, r: -44 },
    { x: 2, y: -18, r: 42 },
    { x: 1, y: -34, r: -8 },
  ];
  return (
    <>
      <path d="M0 46 C 6 16, -6 -14, 2 -44" fill="none" stroke={p.leaf} strokeWidth="2.6" strokeLinecap="round" />
      {leaves.map((l, i) => (
        <ellipse key={i} cx={l.x + (l.r < 0 ? -8 : 8)} cy={l.y} rx="5.5" ry="12" fill={p.leaf} transform={`rotate(${l.r} ${l.x} ${l.y})`} />
      ))}
    </>
  );
}

function Tulip({ p }: { p: Palette }) {
  return (
    <>
      <path d="M0 6 C 1 22, -2 34, 0 47" fill="none" stroke={p.leaf} strokeWidth="2.6" strokeLinecap="round" />
      <ellipse cx="9" cy="30" rx="5" ry="13" fill={p.leaf} transform="rotate(38 9 30)" />
      <path d="M-17 -6 C -19 -30, -7 -38, 0 -25 C 7 -38, 19 -30, 17 -6 C 15 12, -15 12, -17 -6 Z" fill={p.petal} />
      <path d="M0 -25 C -4 -14, -4 0, 0 8" fill="none" stroke={p.center} strokeWidth="2" opacity=".7" />
    </>
  );
}

function Buds({ p }: { p: Palette }) {
  return (
    <>
      <path d="M0 44 C -2 20, 8 0, 18 -22 M0 30 C -10 14, -20 0, -24 -16" fill="none" stroke={p.leaf} strokeWidth="2.2" strokeLinecap="round" />
      {[
        [18, -26, 8],
        [-24, -20, 7],
        [6, -6, 5],
        [-12, 4, 4.5],
      ].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={p.petal} />
      ))}
    </>
  );
}

const MOTIFS = [Blossom, Blossom, Daisy, Daisy, Tulip, Sprig, Buds];

/* ---------- Layout ---------- */

/** Small seeded PRNG: the same "random" garden every visit, so nothing jumps between loads. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Flower {
  x: number;
  y: number;
  size: number;
  rotate: number;
  opacity: number;
  motif: number;
  palette: number;
  dur: number;
  delay: number;
}

function garden(): Flower[] {
  const rand = mulberry32(1211);
  const cols = 5;
  const rows = 5;
  const out: Flower[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (rand() < 0.14) continue; // leave a few gaps so it doesn't read as a grid
      out.push({
        x: ((c + 0.12 + rand() * 0.76) / cols) * 100,
        y: ((r + 0.12 + rand() * 0.76) / rows) * 100,
        size: 54 + Math.round(rand() * 80),
        rotate: Math.round(rand() * 360),
        opacity: 0.4 + rand() * 0.4,
        motif: Math.floor(rand() * MOTIFS.length),
        palette: Math.floor(rand() * PALETTES.length),
        dur: 11 + rand() * 8,
        delay: -rand() * 18,
      });
    }
  }
  return out;
}

/**
 * Botanical illustrations scattered behind the content. Fixed, non-interactive
 * and low-contrast against the canvas, so they never compete with text or taps.
 * They fade in with a short capped stagger when the theme turns on and sway
 * slowly (CSS, compositor-only); under reduced motion they stay still.
 */
export function FloralBackdrop({ on }: { on: boolean }) {
  const flowers = useMemo(garden, []);
  return (
    <AnimatePresence>
      {on && (
        <motion.div
          key="floral"
          className="floral-layer"
          aria-hidden
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.5, ease: ease.decelerate } }}
          exit={{ opacity: 0, transition: { duration: 0.3, ease: ease.accelerate } }}
        >
          {flowers.map((f, i) => (
            <FlowerView key={i} f={f} i={i} />
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function FlowerView({ f, i }: { f: Flower; i: number }): ReactNode {
  const Motif = MOTIFS[f.motif];
  return (
    <motion.div
      className="floral-flower"
      style={
        {
          '--x': `${f.x}%`,
          '--y': `${f.y}%`,
          '--size': `${f.size}px`,
          '--r': `${f.rotate}deg`,
          '--dur': `${f.dur.toFixed(1)}s`,
          '--delay': `${f.delay.toFixed(1)}s`,
        } as CSSProperties
      }
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: f.opacity, scale: 1 }}
      transition={{ duration: 0.6, ease: ease.decelerate, delay: staggerDelay(i, 0.025, 10) }}
    >
      <svg viewBox="-50 -50 100 100">
        <Motif p={PALETTES[f.palette]} />
      </svg>
    </motion.div>
  );
}

/* ---------- Glass glow ---------- */

/**
 * The glass canvas (colours from the theme's CSS variables): soft light pooling at the
 * top, a darker floor, and two blurred orbs that drift very slowly (transform only, still
 * under reduced motion). Fixed behind everything, never tappable.
 */
export function GlowBackdrop({ on }: { on: boolean }) {
  return (
    <AnimatePresence>
      {on && (
        <motion.div
          key="glow"
          aria-hidden
          className="glow-canvas pointer-events-none fixed inset-0 -z-10 overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: ease.standard }}
        >
          <span className="glow-orb glow-orb-a" />
          <span className="glow-orb glow-orb-b" />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
