import { useId, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Droplet, Plus, X } from 'lucide-react';
import { DAY_TYPE_BY_ID, DAY_TYPES, ROUTINE_SLOTS, TONE } from '../config';
import { addDays, formatLong, relativeDay } from '../lib/date';
import { cx } from '../lib/format';
import { cycleHint } from '../lib/period';
import { dayTypeFor, getDay } from '../lib/selectors';
import { ease, spring } from '../motion/tokens';
import { useReduceMotion } from '../motion/reduced-motion';
import { useStore } from '../state/store';
import type { DayTypeId, RoutineSlot } from '../types';
import { CheckMark } from '../components/motion/Check';
import { ProgressBar } from '../components/motion/Progress';
import { RollingNumber } from '../components/motion/RollingNumber';
import { Segmented } from '../components/motion/Segmented';
import { useSlideDirection } from '../components/WeekStrip';
import { Button, IconButton, inputClass, Pill } from '../components/ui/primitives';
import type { ViewProps } from './types';

/**
 * Day-type mode switch: the three columns re-enter in the direction of the
 * tab you moved to, staggered left→right by 40 ms so the change reads as one
 * wave instead of a flash (change blindness).
 */
const columnVariants = {
  enter: ({ dir }: { dir: number; i: number }) => ({ opacity: 0, x: dir * 18 }),
  center: ({ i }: { dir: number; i: number }) => ({
    opacity: 1,
    x: 0,
    transition: { x: { ...spring.standard, delay: i * 0.04 }, opacity: { duration: 0.18, delay: i * 0.04 } },
  }),
  exit: ({ dir }: { dir: number; i: number }) => ({
    opacity: 0,
    x: dir * -12,
    transition: { duration: 0.12, ease: ease.accelerate },
  }),
};

export function SkinHairView({ date, setDate, today }: ViewProps) {
  const { data, actions } = useStore();
  const day = getDay(data, date);
  const type = dayTypeFor(data, date);
  const def = DAY_TYPE_BY_ID[type];
  const routine = data.routinesByDayType[type];
  const hint = cycleHint(data, date);
  const typeIndex = DAY_TYPES.findIndex((d) => d.id === type);
  const dir = useSlideDirection(typeIndex) * (useReduceMotion() ? 0 : 1);

  const all = [...routine.morning, ...routine.night, ...routine.hair];
  const done = all.filter((s) => day.routineDone.includes(s.id)).length;
  const pctDone = all.length ? Math.round((done / all.length) * 100) : 0;

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-line bg-card p-5 shadow-card sm:p-6" aria-label="Routine for the day">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-1">
              <IconButton icon={ChevronLeft} label="Previous day" size="sm" subtle onClick={() => setDate(addDays(date, -1))} />
              <p className="text-[13px] text-muted">
                {formatLong(date)} · {relativeDay(date, today)}
              </p>
              <IconButton icon={ChevronRight} label="Next day" size="sm" subtle onClick={() => setDate(addDays(date, 1))} />
            </div>
            <h1 className="mt-1 text-[28px] leading-tight font-semibold tracking-[-0.02em]">Skin & Hair</h1>
            <p className="mt-1 text-sm text-muted">{def.description}</p>
            {hint && (
              <p className="mt-2 flex max-w-[52ch] items-start gap-2 rounded-xl bg-rose-50 px-3 py-2 text-[13px] text-rose-700">
                <Droplet className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                {hint.skin}
              </p>
            )}
          </div>
          <div className="w-full max-w-[240px] min-w-[180px] max-sm:max-w-none">
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] font-medium text-ink-soft">Steps done</span>
              <span className="text-xl font-semibold">
                <RollingNumber value={done} />
                <span className="text-sm font-normal text-muted"> / {all.length}</span>
              </span>
            </div>
            <ProgressBar value={pctDone} label={`Routine ${pctDone}% done`} className="mt-2" height="h-2" fillClassName={TONE[def.tone].dot} />
          </div>
        </div>

        <div className="mt-5 overflow-x-auto pb-1 no-scrollbar">
          <Segmented<DayTypeId>
            ariaLabel="Day type"
            value={type}
            onChange={(t) => actions.setDayType(date, t)}
            className="max-sm:flex max-sm:w-full"
            fill={false}
            options={DAY_TYPES.map((t) => ({
              value: t.id,
              label: (
                <span className="flex items-center gap-2">
                  <span className={cx('size-1.5 rounded-full', TONE[t.tone].dot)} aria-hidden />
                  {t.label}
                </span>
              ),
            }))}
          />
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-3">
        {ROUTINE_SLOTS.map((slot, i) => {
          const steps = routine[slot.id];
          const slotDone = steps.filter((s) => day.routineDone.includes(s.id)).length;
          const Icon = slot.icon;
          return (
            <section key={slot.id} className="rounded-2xl border border-line bg-card shadow-card" aria-label={slot.label}>
              <header className="flex items-center justify-between gap-2 px-5 pt-4 pb-2">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold">
                  <Icon className="size-4 text-muted" strokeWidth={1.75} aria-hidden />
                  {slot.label}
                </h2>
                <span className="tnum text-xs text-muted">
                  {slotDone}/{steps.length}
                </span>
              </header>
              <div className="relative overflow-hidden px-3 pb-3">
                <AnimatePresence mode="popLayout" initial={false} custom={{ dir, i }}>
                  <motion.ol
                    key={type}
                    custom={{ dir, i }}
                    variants={columnVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                  >
                    <AnimatePresence initial={false}>
                      {steps.map((s, n) => {
                        const checked = day.routineDone.includes(s.id);
                        return (
                          <motion.li
                            key={s.id}
                            layout="position"
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, transition: { duration: 0.12 } }}
                            className="group flex items-start rounded-xl hover:bg-subtle/70"
                          >
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={checked}
                              onClick={() => actions.toggleRoutineStep(date, s.id)}
                              className="press flex min-w-0 flex-1 items-start gap-3 px-2 py-2.5 text-left"
                            >
                              <span className="pt-0.5">
                                <CheckMark checked={checked} />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span
                                  className={cx(
                                    'block text-[14.5px] transition-colors duration-150',
                                    checked ? 'text-muted line-through decoration-line-strong' : 'text-ink',
                                  )}
                                >
                                  <span className="tnum mr-1.5 text-muted">{n + 1}.</span>
                                  {s.name}
                                </span>
                                {(s.product || s.note) && (
                                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                                    {s.product && <Pill tone={def.tone}>{s.product}</Pill>}
                                    {s.note && <span className="text-xs text-muted">{s.note}</span>}
                                  </span>
                                )}
                              </span>
                            </button>
                            <IconButton
                              icon={X}
                              label={`Remove step ${s.name}`}
                              size="sm"
                              subtle
                              onClick={() => actions.removeRoutineStep(type, slot.id, s.id)}
                              className="mt-1.5 mr-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                            />
                          </motion.li>
                        );
                      })}
                    </AnimatePresence>
                    {steps.length === 0 && (
                      <li className="px-2 py-3 text-sm text-muted">
                        No {slot.label.toLowerCase()} steps for {def.label} days.
                      </li>
                    )}
                  </motion.ol>
                </AnimatePresence>
                <AddStep dayType={type} slot={slot.id} />
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function AddStep({ dayType, slot }: { dayType: DayTypeId; slot: RoutineSlot }) {
  const { data, actions } = useStore();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [product, setProduct] = useState('');
  const listId = useId();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    actions.addRoutineStep(dayType, slot, { name: name.trim(), product: product.trim() || undefined });
    setName('');
    setProduct('');
  };

  return (
    <div className="mt-1 px-2">
      <AnimatePresence initial={false} mode="popLayout">
        {open ? (
          <motion.form
            key="form"
            onSubmit={submit}
            onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            className="space-y-2 rounded-xl bg-subtle/60 p-2"
          >
            <input autoFocus className={cx(inputClass, 'h-9')} placeholder="Step, e.g. Toner" value={name} onChange={(e) => setName(e.target.value)} aria-label="Step name" />
            <input
              className={cx(inputClass, 'h-9')}
              placeholder="Product (optional)"
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              list={listId}
              aria-label="Product"
            />
            <datalist id={listId}>
              {data.products.map((p) => (
                <option key={p.id} value={`${p.brand} ${p.name}`} />
              ))}
            </datalist>
            <div className="flex justify-end gap-1.5">
              <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
                Done
              </Button>
              <Button size="sm" type="submit" variant="primary" icon={Plus} disabled={!name.trim()}>
                Add
              </Button>
            </div>
          </motion.form>
        ) : (
          <motion.div key="btn" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.08 } }}>
            <Button size="sm" variant="ghost" icon={Plus} onClick={() => setOpen(true)} className="w-full justify-start text-muted">
              Add step
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

