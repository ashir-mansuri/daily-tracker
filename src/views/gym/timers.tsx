import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Pause, Play, Plus, RotateCcw, SkipForward, Timer } from 'lucide-react';
import { formatClock } from '../../lib/gym';
import { cx } from '../../lib/format';
import { ease, spring } from '../../motion/tokens';
import type { IntervalConfig } from '../../types';
import { Button } from '../../components/ui/primitives';

/* ---------- Clock + cues ---------- */

/** Re-render every `ms` while active. Timers derive time from Date.now(), so a throttled tab never drifts. */
export function useTicker(active: boolean, ms = 250) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setTick((t) => t + 1), ms);
    return () => window.clearInterval(id);
  }, [active, ms]);
}

let audio: AudioContext | null = null;

/** Create/resume the audio context inside a tap so iOS allows the later cue. */
export function primeAudio() {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
  } catch {
    audio = null;
  }
}

/** A soft two-tone cue plus a vibration where supported. Silent if audio is unavailable. */
export function cue(kind: 'end' | 'phase' = 'end') {
  try {
    navigator.vibrate?.(kind === 'end' ? [120, 60, 120] : 80);
  } catch {
    /* ignore */
  }
  if (!audio) return;
  const notes = kind === 'end' ? [660, 880] : [740];
  notes.forEach((f, i) => {
    const t = audio!.currentTime + i * 0.16;
    const osc = audio!.createOscillator();
    const gain = audio!.createGain();
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.18, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    osc.connect(gain).connect(audio!.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  });
}

function Ring({ progress, size = 44, stroke = 4, className }: { progress: number; size?: number; stroke?: number; className?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={cx('-rotate-90', className)} aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity={0.18} strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - Math.max(0, Math.min(1, progress)))}
      />
    </svg>
  );
}

/* ---------- Rest timer (global, survives tab switches) ---------- */

interface RestState {
  endAt: number;
  total: number;
  label: string;
}
interface RestApi {
  start: (seconds: number, label: string) => void;
  skip: () => void;
}
const RestContext = createContext<RestApi>({ start: () => {}, skip: () => {} });
export const useRestTimer = () => useContext(RestContext);

export function RestTimerProvider({ children }: { children: ReactNode }) {
  const [rest, setRest] = useState<RestState | null>(null);
  const start = useCallback((seconds: number, label: string) => {
    if (seconds <= 0) return;
    primeAudio();
    setRest({ endAt: Date.now() + seconds * 1000, total: seconds, label });
  }, []);
  const skip = useCallback(() => setRest(null), []);
  return (
    <RestContext.Provider value={{ start, skip }}>
      {children}
      {createPortal(
        <AnimatePresence>{rest && <RestPill key="rest" rest={rest} setRest={setRest} />}</AnimatePresence>,
        document.body,
      )}
    </RestContext.Provider>
  );
}

/**
 * Floating rest countdown. Springs up from the bottom edge (thumb zone on phones,
 * bottom-right on desktop), stays interruptible: +15 s and Skip work mid-countdown.
 */
function RestPill({ rest, setRest }: { rest: RestState; setRest: (r: RestState | null) => void }) {
  useTicker(true, 250);
  const remaining = Math.max(0, (rest.endAt - Date.now()) / 1000);
  const done = remaining <= 0;
  const announced = useRef(false);

  useEffect(() => {
    if (!done || announced.current) return;
    announced.current = true;
    cue('end');
    const t = window.setTimeout(() => setRest(null), 2500);
    return () => window.clearTimeout(t);
  }, [done, setRest]);

  return (
    <motion.div
      role="timer"
      aria-label={`Rest timer for ${rest.label}`}
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: { ...spring.snappy, opacity: { duration: 0.15 } } }}
      exit={{ opacity: 0, y: 16, transition: { duration: 0.16, ease: ease.accelerate } }}
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.75rem+var(--bottom-bar-h,0px))] z-[110] mx-auto flex max-w-sm items-center gap-3 rounded-2xl bg-ink px-3 py-2.5 text-on-ink shadow-pop md:inset-x-auto md:right-6 md:bottom-6"
    >
      <span className="relative grid place-items-center text-on-ink/90">
        <Ring progress={rest.total ? remaining / rest.total : 0} />
        <Timer className="absolute size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-on-ink/70">{done ? 'Rest done, next set' : `Rest · ${rest.label}`}</span>
        <span className="tnum block text-xl leading-tight font-semibold" aria-live="off">
          {formatClock(remaining)}
        </span>
      </span>
      {!done && (
        <button
          type="button"
          onClick={() => setRest({ ...rest, endAt: rest.endAt + 15_000, total: rest.total + 15 })}
          className="press flex h-9 items-center gap-1 rounded-full bg-on-ink/15 px-3 text-[13px] font-semibold hover:bg-on-ink/25"
        >
          <Plus className="size-3.5" aria-hidden />
          15s
        </button>
      )}
      <button
        type="button"
        onClick={() => setRest(null)}
        aria-label={done ? 'Dismiss rest timer' : 'Skip rest'}
        className="press grid size-9 place-items-center rounded-full bg-on-ink/15 hover:bg-on-ink/25"
      >
        <SkipForward className="size-4" aria-hidden />
      </button>
      <span className="sr-only-text" aria-live="polite">
        {done ? 'Rest finished' : ''}
      </span>
    </motion.div>
  );
}

/* ---------- Interval (HIIT) timer ---------- */

type Segment = { kind: 'work' | 'rest'; round: number; sec: number };

function segmentsFor(cfg: IntervalConfig): Segment[] {
  const out: Segment[] = [];
  for (let r = 1; r <= cfg.rounds; r++) {
    out.push({ kind: 'work', round: r, sec: cfg.workSec });
    if (r < cfg.rounds && cfg.restSec > 0) out.push({ kind: 'rest', round: r, sec: cfg.restSec });
  }
  return out;
}

/**
 * Work/rest interval timer. Time is derived from timestamps (pause stores the
 * elapsed time), each phase change gives a cue and a polite announcement, and
 * the phase colour carries state with or without motion.
 */
export function IntervalTimer({
  config,
  onConfig,
  onComplete,
  compact = false,
}: {
  config: IntervalConfig;
  onConfig?: (c: IntervalConfig) => void;
  onComplete?: (totalSec: number) => void;
  compact?: boolean;
}) {
  const [run, setRun] = useState<{ startedAt: number | null; elapsedMs: number }>({ startedAt: null, elapsedMs: 0 });
  const running = run.startedAt !== null;
  useTicker(running, 200);

  const segs = segmentsFor(config);
  const total = segs.reduce((n, s) => n + s.sec, 0);
  const elapsed = (run.elapsedMs + (running ? Date.now() - (run.startedAt ?? 0) : 0)) / 1000;
  const finished = elapsed >= total && total > 0;

  let acc = 0;
  let index = segs.length - 1;
  for (let i = 0; i < segs.length; i++) {
    if (elapsed < acc + segs[i].sec) {
      index = i;
      break;
    }
    acc += segs[i].sec;
  }
  const seg = segs[index];
  const segStart = segs.slice(0, index).reduce((n, s) => n + s.sec, 0);
  const segRemaining = finished ? 0 : seg ? seg.sec - (elapsed - segStart) : 0;

  const lastIndex = useRef(-1);
  const completed = useRef(false);
  const [announce, setAnnounce] = useState('');
  const latest = useRef({ onComplete, total, seg, rounds: config.rounds });
  latest.current = { onComplete, total, seg, rounds: config.rounds };

  useEffect(() => {
    if (finished) {
      if (completed.current) return; // fire once per run
      completed.current = true;
      lastIndex.current = -1;
      setRun((r) => (r.startedAt ? { startedAt: null, elapsedMs: latest.current.total * 1000 } : r));
      cue('end');
      setAnnounce('Intervals complete');
      latest.current.onComplete?.(latest.current.total);
      return;
    }
    completed.current = false;
    if (!running || index === lastIndex.current) return;
    if (lastIndex.current !== -1) cue('phase');
    lastIndex.current = index;
    const s = latest.current.seg;
    if (s) setAnnounce(`Round ${s.round} of ${latest.current.rounds}: ${s.kind}`);
  }, [index, finished, running]);

  const toggle = () => {
    primeAudio();
    if (finished) {
      setRun({ startedAt: Date.now(), elapsedMs: 0 });
      return;
    }
    setRun((r) => (r.startedAt ? { startedAt: null, elapsedMs: r.elapsedMs + Date.now() - r.startedAt } : { startedAt: Date.now(), elapsedMs: r.elapsedMs }));
  };
  const reset = () => {
    setRun({ startedAt: null, elapsedMs: 0 });
    lastIndex.current = -1;
  };

  const isWork = seg?.kind === 'work' && !finished;
  const idle = !running && run.elapsedMs === 0;

  return (
    <div className={cx('rounded-2xl border p-4 transition-colors duration-200', isWork && !idle ? 'border-rose-500/30 bg-rose-50' : !idle && !finished ? 'border-sky-500/30 bg-sky-50' : 'border-line bg-subtle/50')}>
      <div className="flex items-center gap-4">
        <span className={cx('relative grid shrink-0 place-items-center', isWork && !idle ? 'text-rose-700' : 'text-sky-700')}>
          <Ring progress={seg && !finished ? 1 - segRemaining / seg.sec : finished ? 1 : 0} size={compact ? 56 : 72} stroke={5} />
          <span className="tnum absolute text-[13px] font-semibold">
            {seg ? `${seg.round}/${config.rounds}` : '—'}
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium tracking-wide text-ink-soft uppercase">
            {finished ? 'Done' : idle ? 'Ready' : isWork ? 'Work' : 'Rest'}
          </p>
          <p className="stat-num tnum text-[32px] leading-none font-semibold tracking-[-0.02em]">{formatClock(idle ? config.workSec : segRemaining)}</p>
          <p className="mt-1 text-xs text-muted">
            {config.rounds} × {config.workSec}s / {config.restSec}s · {formatClock(total)}
          </p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="primary" icon={running ? Pause : Play} onClick={toggle} className="flex-1">
          {running ? 'Pause' : finished ? 'Again' : idle ? 'Start' : 'Resume'}
        </Button>
        <Button size="sm" icon={RotateCcw} onClick={reset} disabled={idle}>
          Reset
        </Button>
      </div>
      {onConfig && idle && (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {(
            [
              ['workSec', 'Work (s)'],
              ['restSec', 'Rest (s)'],
              ['rounds', 'Rounds'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="text-xs text-ink-soft">
              {label}
              <input
                type="number"
                inputMode="numeric"
                min={key === 'restSec' ? 0 : 1}
                max={key === 'rounds' ? 50 : 600}
                value={config[key]}
                onChange={(e) => onConfig({ ...config, [key]: Math.max(key === 'restSec' ? 0 : 1, Number(e.target.value) || 0) })}
                className="tnum mt-1 h-9 w-full rounded-lg border border-line bg-field px-2 text-[15px] outline-none focus:border-ink-soft"
              />
            </label>
          ))}
        </div>
      )}
      <span className="sr-only-text" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}

/* ---------- Hold timer (mobility) ---------- */

export function HoldTimer({ seconds, onDone, label }: { seconds: number; onDone: () => void; label: string }) {
  const [endAt, setEndAt] = useState<number | null>(null);
  useTicker(endAt !== null, 200);
  const remaining = endAt ? Math.max(0, (endAt - Date.now()) / 1000) : seconds;

  useEffect(() => {
    if (endAt && remaining <= 0) {
      setEndAt(null);
      cue('end');
      onDone();
    }
  }, [endAt, remaining, onDone]);

  return (
    <button
      type="button"
      onClick={() => {
        primeAudio();
        setEndAt((e) => (e ? null : Date.now() + seconds * 1000));
      }}
      aria-label={endAt ? `Stop ${label} hold` : `Start ${seconds} second hold for ${label}`}
      className={cx(
        'press relative flex h-10 items-center gap-2 overflow-hidden rounded-full border px-3.5 text-[13px] font-semibold',
        endAt ? 'border-sage-500/40 bg-sage-50 text-sage-700' : 'border-line bg-field hover:bg-subtle',
      )}
    >
      {endAt && (
        <motion.span
          aria-hidden
          className="absolute inset-0 origin-left bg-sage-500/15"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: seconds, ease: 'linear' }}
        />
      )}
      <Timer className="relative size-4" aria-hidden />
      <span className="tnum relative">{endAt ? formatClock(remaining) : `Hold ${seconds}s`}</span>
    </button>
  );
}
