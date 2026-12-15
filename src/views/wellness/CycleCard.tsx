import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarHeart, Droplet, History, Sparkle } from 'lucide-react';
import { CRAMP_LEVELS, CYCLE_LIMITS, CYCLE_MOODS, FLOW_LEVELS } from '../../data/wellness';
import { addDays, formatMedium, formatMonth, formatShort, fromISO, monthGrid, relativeDay } from '../../lib/date';
import { cx } from '../../lib/format';
import { cycleInfo, dayMark, landmarks, PHASES, phaseOfDay, type Phase } from '../../lib/period';
import { spring } from '../../motion/tokens';
import { useReduceMotion } from '../../motion/reduced-motion';
import { useStore } from '../../state/store';
import type { CrampLevel, FlowLevel, ISODate } from '../../types';
import { ImportHistoryDialog } from './ImportHistoryDialog';
import { RollingNumber } from '../../components/motion/RollingNumber';
import { Segmented } from '../../components/motion/Segmented';
import { Toggle } from '../../components/motion/Toggle';
import { useDialog } from '../../components/motion/Dialog';
import { Stepper } from '../../components/ui/fields';
import { Button, Card, inputClass, Pill } from '../../components/ui/primitives';

/** Phase colours for pills and badges (text tokens stay inks; colour is never the only signal). */
const PHASE_STYLE: Record<Phase, { pill: string; active: string }> = {
  menstrual: { pill: 'bg-rose-50 text-rose-700', active: 'bg-rose-500 text-on-accent' },
  follicular: { pill: 'bg-sky-50 text-sky-700', active: 'bg-sky-500 text-on-accent' },
  ovulation: { pill: 'bg-lilac-50 text-lilac-700', active: 'bg-lilac-500 text-on-accent' },
  luteal: { pill: 'bg-sand-50 text-sand-700', active: 'bg-sand-500 text-on-accent' },
};

export function CycleCard({ date, today, setDate }: { date: ISODate; today: ISODate; setDate: (d: ISODate) => void }) {
  const { data, actions } = useStore();
  const c = data.cycleData;
  const info = cycleInfo(c, date);
  const [cMin, cMax] = CYCLE_LIMITS.cycle;
  const [pMin, pMax] = CYCLE_LIMITS.period;
  const importDialog = useDialog();
  const importButton = (
    <Button className="w-full" icon={History} onClick={(e) => importDialog.open(e)} aria-haspopup="dialog">
      Import period history
    </Button>
  );
  const dialogEl = <ImportHistoryDialog dialog={importDialog} today={today} />;

  const settings = (
    <div className="space-y-2">
      <label className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
        <span className="text-[13px] font-medium text-ink-soft">Last period started</span>
        <input
          type="date"
          className={cx(inputClass, 'h-9 w-auto')}
          value={c.lastPeriodStart ?? ''}
          max={today}
          onChange={(e) => /^\d{4}-\d{2}-\d{2}$/.test(e.target.value) && e.target.value <= today && actions.setCycle({ lastPeriodStart: e.target.value })}
        />
      </label>
      <Stepper label="Cycle length" value={c.cycleLength} min={cMin} max={cMax} unit="days" onChange={(cycleLength) => actions.setCycle({ cycleLength })} />
      <Stepper
        label="Period length"
        value={c.periodLength}
        min={pMin}
        max={pMax}
        unit="days"
        onChange={(periodLength) => actions.setCycle({ periodLength })}
      />
    </div>
  );

  if (!c.lastPeriodStart) {
    return (
      <Card title="Cycle, Ovulation & Period" icon={CalendarHeart}>
        <p className="mb-3 text-[13px] text-muted">
          Add when your last period started and your usual lengths. Predictions update as you log new periods.
        </p>
        {settings}
        <Button variant="primary" className="mt-3 w-full" onClick={() => actions.logPeriodStart(today)}>
          My period started today
        </Button>
        <div className="mt-2">{importButton}</div>
        {dialogEl}
      </Card>
    );
  }

  const isLoggedStart = c.lastPeriodStart === date || c.pastStarts.includes(date);

  return (
    <Card title="Cycle, Ovulation & Period" icon={CalendarHeart} subtitle={relativeDay(date, today)}>
      {info ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[13px] text-muted">Cycle day</p>
              <p className="stat-num text-[30px] leading-none font-semibold tracking-[-0.02em]">
                Day <RollingNumber value={info.cycleDay} />
                <span className="text-base font-normal text-muted"> of {info.cycleLength}</span>
              </p>
            </div>
            <PhaseBadge phase={info.phase} />
          </div>
          <p className="mt-2 text-[13px] text-ink-soft">{PHASES[info.phase].hint}</p>
          {info.predicted && (
            <p className="mt-1 text-xs text-muted">
              Predicted: no new period logged since {formatShort(c.lastPeriodStart)}. Tap “Period started” when it begins.
            </p>
          )}

          <DayPills date={date} currentStart={info.currentStart} cycleDay={info.cycleDay} length={info.cycleLength} period={info.periodLength} />

          <dl className="mt-4 grid grid-cols-2 gap-2">
            <KeyDate label="Ovulation day" value={formatMedium(info.ovulationDate)} tone="lilac" />
            <KeyDate label="Fertile window" value={`${formatShort(info.fertileStart)} – ${formatShort(info.fertileEnd)}`} tone="lilac" />
            <div className="col-span-2 rounded-xl border border-rose-500/30 bg-rose-50 px-3 py-2.5">
              <dt className="text-xs font-medium text-rose-700">Next expected period</dt>
              <dd className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="text-[15px] font-semibold">
                  {formatMedium(info.nextStart)} – {formatMedium(info.nextEnd)}
                </span>
                <span className="text-[13px] text-rose-700">
                  Expected in <RollingNumber value={info.daysUntilNext} /> day{info.daysUntilNext === 1 ? '' : 's'}
                </span>
              </dd>
            </div>
          </dl>

          <MiniCalendars date={date} today={today} setDate={setDate} />
        </>
      ) : (
        <p className="text-[13px] text-muted">This day is before your last logged period ({formatShort(c.lastPeriodStart)}).</p>
      )}

      <DayLogForm date={date} today={today} isLoggedStart={isLoggedStart} />

      <details className="group mt-4 border-t border-line pt-3">
        <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between text-[13px] font-medium text-ink-soft">
          Cycle settings
          <span className="text-xs font-normal text-muted group-open:hidden">
            {c.cycleLength}-day cycle · {c.periodLength}-day period
          </span>
        </summary>
        <div className="mt-3 space-y-2">
          {settings}
          {importButton}
          <p className="text-xs text-muted">{c.pastStarts.length + 1} periods in your history.</p>
        </div>
      </details>
      {dialogEl}
      <p className="mt-3 text-[11.5px] text-muted">Estimates from your averages, not medical advice or contraception.</p>
    </Card>
  );
}

function PhaseBadge({ phase }: { phase: Phase }) {
  return (
    <span className={cx('relative inline-flex overflow-hidden rounded-full transition-colors duration-200', PHASE_STYLE[phase].pill)}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={phase}
          className="flex items-center gap-1.5 px-3 py-1 text-[13px] font-medium"
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -14, opacity: 0 }}
          transition={spring.snappy}
        >
          {phase === 'ovulation' ? <Sparkle className="size-3.5" aria-hidden /> : <Droplet className="size-3.5" aria-hidden />}
          {PHASES[phase].label}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function KeyDate({ label, value, tone }: { label: string; value: string; tone: 'lilac' }) {
  return (
    <div className="rounded-xl border border-line px-3 py-2.5">
      <dt className={cx('text-xs font-medium', tone === 'lilac' && 'text-lilac-700')}>{label}</dt>
      <dd className="mt-0.5 text-[14px] font-semibold">{value}</dd>
    </div>
  );
}

/**
 * One pill per cycle day, tinted by phase. The highlight glides between days
 * (shared layoutId) when you tap one to preview it; the strip scrolls itself so
 * today's day is centred.
 */
function DayPills({ date, currentStart, cycleDay, length, period }: { date: ISODate; currentStart: ISODate; cycleDay: number; length: number; period: number }) {
  const [preview, setPreview] = useState(cycleDay);
  const scroller = useRef<HTMLDivElement>(null);
  const reduce = useReduceMotion();
  const lm = landmarks(length, period);

  useEffect(() => setPreview(cycleDay), [cycleDay, date]);
  useEffect(() => {
    const box = scroller.current;
    const el = box?.querySelector<HTMLElement>(`[data-day="${preview}"]`);
    if (!box || !el || box.scrollWidth <= box.clientWidth) return;
    box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
  }, [preview, reduce]);

  const previewDate = addDays(currentStart, preview - 1);
  const previewPhase = phaseOfDay(preview, length, period);

  return (
    <div className="mt-4">
      <div
        ref={scroller}
        role="group"
        aria-label="Cycle days"
        className="no-scrollbar -mx-1 flex snap-x gap-1 overflow-x-auto px-1 py-1 [mask-image:linear-gradient(to_right,transparent,#000_12px,#000_calc(100%-12px),transparent)]"
      >
        {Array.from({ length }, (_, i) => i + 1).map((d) => {
          const ph = phaseOfDay(d, length, period);
          const selected = d === preview;
          return (
            <button
              key={d}
              type="button"
              aria-pressed={selected}
              aria-label={`Day ${d}, ${PHASES[ph].label}${d === lm.ovulationDay ? ', estimated ovulation' : ''}${d === cycleDay ? ', today' : ''}`}
              data-day={d}
              onClick={() => setPreview(d)}
              className={cx(
                'press relative z-0 flex h-12 w-9 shrink-0 snap-center flex-col items-center justify-center rounded-full text-[12.5px] font-semibold',
                PHASE_STYLE[ph].pill,
              )}
            >
              {selected && (
                <motion.span
                  layoutId="cycle-day-pill"
                  className={cx('absolute inset-0 -z-10 rounded-full shadow-card', PHASE_STYLE[ph].active)}
                  transition={spring.snappy}
                />
              )}
              <span className={cx('tnum transition-colors duration-150', selected && 'text-on-accent')}>{d}</span>
              <span
                aria-hidden
                className={cx(
                  'mt-0.5 size-1 rounded-full',
                  d === cycleDay ? (selected ? 'bg-on-accent' : 'bg-ink') : d === lm.ovulationDay ? (selected ? 'bg-on-accent/80' : 'bg-lilac-500') : 'bg-transparent',
                )}
              />
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-xs text-muted" aria-live="polite">
        Day {preview} · {formatMedium(previewDate)} · {PHASES[previewPhase].label}
        {preview === lm.ovulationDay && ' (estimated ovulation)'}
        {preview === cycleDay && ' · today'}
      </p>
    </div>
  );
}

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** This month and next, marking period days (logged / predicted), the fertile window and ovulation. */
function MiniCalendars({ date, today, setDate }: { date: ISODate; today: ISODate; setDate: (d: ISODate) => void }) {
  const { data } = useStore();
  const d = fromISO(date);
  const months = [0, 1].map((i) => new Date(d.getFullYear(), d.getMonth() + i, 1));
  return (
    <div className="mt-4 border-t border-line pt-3">
      {/* Phones: one month per view, swipe (snap) to the next, so each date is a 36 px target. */}
      <div className="no-scrollbar grid snap-x snap-mandatory auto-cols-[100%] grid-flow-col gap-3 overflow-x-auto overscroll-x-contain sm:auto-cols-[calc(50%-6px)]">
        {months.map((m) => {
          const y = m.getFullYear();
          const mo = m.getMonth();
          const grid = monthGrid(y, mo);
          const weeks = grid[35] && fromISO(grid[35]).getMonth() === mo ? 6 : 5;
          return (
            <div key={`${y}-${mo}`} className="snap-start">
              <p className="mb-1 text-[12.5px] font-semibold">
                {formatMonth(y, mo)}
                {mo !== d.getMonth() && <span className="font-normal text-muted sm:hidden"> · next month</span>}
                {mo === d.getMonth() && <span className="font-normal text-muted sm:hidden"> · swipe for next</span>}
              </p>
              <div className="grid grid-cols-7 gap-y-0.5 text-center text-[10.5px] text-muted" aria-hidden>
                {WEEKDAYS.map((w, i) => (
                  <span key={i}>{w}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-y-0.5">
                {grid.slice(0, weeks * 7).map((iso) => {
                  const inMonth = fromISO(iso).getMonth() === mo;
                  if (!inMonth) return <span key={iso} />;
                  const mark = dayMark(data.cycleData, iso);
                  const label = [
                    formatMedium(iso),
                    mark.period === 'logged' && 'period',
                    mark.period === 'predicted' && 'predicted period',
                    mark.ovulation && 'estimated ovulation',
                    !mark.ovulation && mark.fertile && 'fertile window',
                    iso === today && 'today',
                  ]
                    .filter(Boolean)
                    .join(', ');
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => setDate(iso)}
                      aria-label={label}
                      aria-pressed={iso === date}
                      className={cx(
                        'press mx-auto grid aspect-square w-full max-w-9 place-items-center rounded-full text-[12.5px] tnum sm:max-w-7 sm:text-[11px]',
                        mark.period === 'logged' && 'bg-rose-500 font-semibold text-on-accent',
                        mark.period === 'predicted' && 'border-[1.5px] border-dashed border-rose-500 text-rose-700',
                        !mark.period && mark.ovulation && 'bg-lilac-500 font-semibold text-on-accent',
                        !mark.period && !mark.ovulation && mark.fertile && 'bg-lilac-50 text-lilac-700',
                        !mark.period && !mark.fertile && 'text-ink-soft hover:bg-subtle',
                        iso === today && 'ring-2 ring-ink ring-offset-1',
                        iso === date && iso !== today && 'ring-1 ring-ink-soft',
                      )}
                    >
                      {fromISO(iso).getDate()}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-muted">
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-rose-500" aria-hidden /> Period
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border-[1.5px] border-dashed border-rose-500" aria-hidden /> Predicted period
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-lilac-50 ring-1 ring-lilac-500/40" aria-hidden /> Fertile window
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-lilac-500" aria-hidden /> Ovulation
        </li>
      </ul>
    </div>
  );
}

/** Quick daily log: flow, cramps, mood, spotting, and "period started" for the viewed day. */
function DayLogForm({ date, today, isLoggedStart }: { date: ISODate; today: ISODate; isLoggedStart: boolean }) {
  const { data, actions } = useStore();
  const log = data.cycleData.logs[date] ?? {};
  return (
    <div className="mt-4 space-y-3 border-t border-line pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-ink-soft">Log for {date === today ? 'today' : formatMedium(date)}</p>
        <AnimatePresence initial={false} mode="popLayout">
          {isLoggedStart ? (
            <motion.span key="logged" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={spring.playful}>
              <Pill tone="rose" dot>
                Period start logged
              </Pill>
            </motion.span>
          ) : (
            date <= today && (
              <motion.span key="btn" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Button size="sm" onClick={() => actions.logPeriodStart(date)}>
                  Period started {date === today ? 'today' : 'this day'}
                </Button>
              </motion.span>
            )
          )}
        </AnimatePresence>
      </div>
      <div>
        <p className="mb-1 text-xs text-muted">Flow</p>
        <Segmented<FlowLevel>
          ariaLabel="Flow"
          size="xs"
          fill
          value={log.flow}
          onChange={(flow) => actions.setCycleLog(date, { flow: log.flow === flow ? undefined : flow })}
          options={FLOW_LEVELS.map((f) => ({
            value: f.id,
            label: f.label,
            ...(f.id !== 'none' && { indicatorClassName: 'bg-rose-50', activeTextClassName: 'text-rose-700' }),
          }))}
        />
      </div>
      <div>
        <p className="mb-1 text-xs text-muted">Cramps</p>
        <Segmented<CrampLevel>
          ariaLabel="Cramps"
          size="xs"
          fill
          value={log.cramps}
          onChange={(cramps) => actions.setCycleLog(date, { cramps: log.cramps === cramps ? undefined : cramps })}
          options={CRAMP_LEVELS.map((x) => ({ value: x.id, label: x.label }))}
        />
      </div>
      <div>
        <p className="mb-1 text-xs text-muted">Mood</p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mood">
          {CYCLE_MOODS.map((m) => {
            const on = log.mood === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={on}
                onClick={() => actions.setCycleLog(date, { mood: on ? undefined : m.id })}
                className={cx(
                  'press h-8 rounded-full border px-3 text-[13px] font-medium transition-colors duration-150 [@media(pointer:coarse)]:h-10',
                  on ? 'border-ink bg-ink text-on-ink' : 'border-line bg-field text-ink-soft hover:bg-subtle',
                )}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(log.spotting)}
        onClick={() => actions.setCycleLog(date, { spotting: log.spotting ? undefined : true })}
        className="flex w-full items-center justify-between gap-3 rounded-xl border border-line px-3 py-2 text-left"
      >
        <span className="text-[13px] font-medium text-ink-soft">Spotting</span>
        <Toggle on={Boolean(log.spotting)} />
      </button>
    </div>
  );
}
