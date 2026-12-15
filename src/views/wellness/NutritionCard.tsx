import { forwardRef, useImperativeHandle, useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, Plus, Sparkles, Trash2, Utensils } from 'lucide-react';
import { MEAL_SLOTS } from '../../config';
import { dailyTargets } from '../../lib/body';
import { relativeDay } from '../../lib/date';
import { cx, pct } from '../../lib/format';
import { slotForHour, suggestions, totals, type Suggestion } from '../../lib/nutrition';
import { spring } from '../../motion/tokens';
import { useStore } from '../../state/store';
import type { ISODate, MealSlot, NutritionEntry } from '../../types';
import { ProgressBar } from '../../components/motion/Progress';
import { RollingNumber } from '../../components/motion/RollingNumber';
import { Segmented } from '../../components/motion/Segmented';
import { useToast } from '../../components/motion/Toast';
import { Button, Card, IconButton, inputClass } from '../../components/ui/primitives';

const SLOT_LABEL = Object.fromEntries(MEAL_SLOTS.map((s) => [s.id, s.label])) as Record<MealSlot, string>;

/**
 * Food log for a day: calories and protein against the Body targets (rolling
 * numbers, springy bars), a quick-add form with optional carbs, fat and fibre,
 * one-tap pre-fills from the meal plan and recent foods, and entries grouped
 * by meal. New entries lift in; removed ones collapse with an Undo toast.
 */
export function NutritionCard({ date, today }: { date: ISODate; today: ISODate }) {
  const { data, actions } = useStore();
  const toast = useToast();
  const entries = data.nutritionEntries[date] ?? [];
  const t = totals(entries);
  const targets = dailyTargets(data.bodyProfile);
  const sugg = useMemo(() => suggestions(data, date), [data, date]);
  const formRef = useRef<QuickAddHandle>(null);

  const remove = (e: NutritionEntry) => {
    const index = entries.findIndex((x) => x.id === e.id);
    actions.removeFood(date, e.id);
    toast({ message: `Removed ${e.name}`, action: { label: 'Undo', onClick: () => actions.restoreFood(date, e, index) } });
  };

  return (
    <Card title="Food log" icon={Utensils} subtitle={relativeDay(date, today)}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Target label="Calories" unit="kcal" eaten={t.kcal} target={targets.kcal} fill="bg-sand-500" />
        <Target label="Protein" unit="g" eaten={t.protein} target={targets.protein} fill="bg-sage-500" />
      </div>
      <p className="tnum mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Other macros">
        <span>
          Carbs <span className="font-medium text-ink-soft">{t.carbs} g</span>
        </span>
        <span>
          Fat <span className="font-medium text-ink-soft">{t.fat} g</span>
        </span>
        <span>
          Fibre <span className="font-medium text-ink-soft">{t.fiber} g</span>
        </span>
      </p>

      <div className="mt-4 border-t border-line pt-3">
        {sugg.length > 0 && (
          <div className="mb-3">
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted">
              <Sparkles className="size-3.5" aria-hidden /> One tap to fill in
            </p>
            <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
              {sugg.map((s) => (
                <button
                  key={`${s.source}-${s.name}`}
                  type="button"
                  onClick={() => formRef.current?.fill(s)}
                  className="press shrink-0 rounded-full border border-line bg-field px-3 py-1.5 text-left text-[12.5px] hover:bg-subtle [@media(pointer:coarse)]:py-2"
                >
                  <span className="font-medium">{s.name}</span>
                  <span className="ml-1.5 text-muted">
                    {s.source === 'plan' ? `${SLOT_LABEL[s.slot]} plan` : 'recent'}
                    {s.macros ? ` · ${Math.round(s.macros.kcal)} kcal` : ''}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        <QuickAdd ref={formRef} date={date} onAdd={(f) => actions.addFood(date, f)} />
      </div>

      <div className="mt-4 space-y-3">
        {entries.length === 0 && <p className="text-[13px] text-muted">Nothing logged for this day yet.</p>}
        {MEAL_SLOTS.map((slot) => {
          const list = entries.filter((e) => e.slot === slot.id);
          if (!list.length) return null;
          const sub = totals(list);
          return (
            <section key={slot.id} aria-label={slot.label}>
              <h3 className="mb-1 flex items-baseline justify-between text-xs font-semibold tracking-wide text-muted uppercase">
                {slot.label}
                <span className="tnum font-normal tracking-normal normal-case">
                  {sub.kcal} kcal · {sub.protein} g protein
                </span>
              </h3>
              <ul className="divide-y divide-line rounded-xl border border-line">
                <AnimatePresence initial={false}>
                  {list.map((e) => (
                    <motion.li
                      key={e.id}
                      layout="position"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, transition: { duration: 0.12 } }}
                      transition={spring.standard}
                      className="flex items-center gap-3 px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-medium">{e.name}</p>
                        <p className="tnum text-xs text-muted">
                          {Math.round(e.kcal)} kcal · {Math.round(e.protein)} g protein
                          {e.carbs !== undefined || e.fat !== undefined || e.fiber !== undefined
                            ? ` · C ${Math.round(e.carbs ?? 0)} · F ${Math.round(e.fat ?? 0)} · Fb ${Math.round(e.fiber ?? 0)}`
                            : ''}
                        </p>
                      </div>
                      <IconButton icon={Trash2} label={`Remove ${e.name}`} size="sm" subtle onClick={() => remove(e)} />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          );
        })}
      </div>
    </Card>
  );
}

/** Eaten vs target: rolling numbers, a springy bar, and what's left or over. */
export function Target({
  label,
  unit,
  eaten,
  target,
  fill,
  compact = false,
}: {
  label: string;
  unit: string;
  eaten: number;
  target: number | null;
  fill: string;
  compact?: boolean;
}) {
  const left = target !== null ? target - eaten : null;
  return (
    <div className={cx(!compact && 'rounded-xl border border-line px-3 py-2.5')}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs font-medium text-muted">{label}</p>
        <p className="tnum text-xs text-muted">
          {left === null ? 'Set a target in Body' : left >= 0 ? `${left.toLocaleString('en-IN')} ${unit} left` : `${(-left).toLocaleString('en-IN')} ${unit} over`}
        </p>
      </div>
      <p className={cx('tnum font-semibold tracking-[-0.02em]', compact ? 'text-[17px]' : 'stat-num text-[22px]')}>
        <RollingNumber value={eaten} />
        <span className="text-[13px] font-normal text-muted">
          {target !== null ? ` / ${target.toLocaleString('en-IN')}` : ''} {unit}
        </span>
      </p>
      <ProgressBar
        value={target ? pct(eaten, target) : 0}
        label={`${label} ${eaten} of ${target ?? '–'} ${unit}`}
        className="mt-1.5"
        fillClassName={left !== null && left < 0 ? 'bg-rose-500' : fill}
      />
    </div>
  );
}

/* ---------- Quick add ---------- */

interface QuickAddHandle {
  fill: (s: Suggestion) => void;
}

const MACROS = [
  { key: 'carbs', label: 'Carbs', max: 1000 },
  { key: 'fat', label: 'Fat', max: 1000 },
  { key: 'fiber', label: 'Fibre', max: 300 },
] as const;


const QuickAdd = forwardRef<QuickAddHandle, { date: ISODate; onAdd: (f: Omit<NutritionEntry, 'id'>) => void }>(function QuickAdd({ onAdd }, ref) {
  const [name, setName] = useState('');
  const [slot, setSlot] = useState<MealSlot>(() => slotForHour(new Date().getHours()));
  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const [extra, setExtra] = useState<Record<'carbs' | 'fat' | 'fiber', string>>({ carbs: '', fat: '', fiber: '' });
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const kcalRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  useImperativeHandle(ref, () => ({
    fill: (s) => {
      setName(s.name);
      setSlot(s.slot);
      setError(null);
      if (s.macros) {
        setKcal(String(Math.round(s.macros.kcal)));
        setProtein(String(Math.round(s.macros.protein)));
        setExtra({
          carbs: s.macros.carbs !== undefined ? String(Math.round(s.macros.carbs)) : '',
          fat: s.macros.fat !== undefined ? String(Math.round(s.macros.fat)) : '',
          fiber: s.macros.fiber !== undefined ? String(Math.round(s.macros.fiber)) : '',
        });
        nameRef.current?.focus();
      } else {
        setKcal('');
        setProtein('');
        setExtra({ carbs: '', fat: '', fiber: '' });
        kcalRef.current?.focus();
      }
    },
  }));

  const n = (v: string, max: number) => {
    if (v.trim() === '') return undefined;
    const x = Number(v.replace(',', '.'));
    return Number.isFinite(x) && x >= 0 && x <= max ? x : NaN;
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const title = name.trim();
    if (!title) return setError('Add a food or meal name.');
    const k = n(kcal, 5000);
    const p = n(protein, 500);
    if (k === undefined || Number.isNaN(k)) return setError('Calories: a number from 0 to 5000.');
    if (Number.isNaN(p)) return setError('Protein: a number from 0 to 500 g.');
    const macros: Partial<Record<'carbs' | 'fat' | 'fiber', number>> = {};
    for (const m of MACROS) {
      const v = n(extra[m.key], m.max);
      if (Number.isNaN(v)) return setError(`${m.label}: a number from 0 to ${m.max} g.`);
      if (v !== undefined) macros[m.key] = v;
    }
    onAdd({ name: title.slice(0, 80), slot, kcal: k, protein: p ?? 0, ...macros });
    setName('');
    setKcal('');
    setProtein('');
    setExtra({ carbs: '', fat: '', fiber: '' });
    setError(null);
    nameRef.current?.focus();
  };

  return (
    <form onSubmit={submit} className="space-y-2" aria-label="Add food">
      <Segmented<MealSlot> ariaLabel="Meal" size="xs" fill value={slot} onChange={setSlot} options={MEAL_SLOTS.map((s) => ({ value: s.id, label: s.label }))} />
      <div className="grid grid-cols-[1fr_5.5rem_5rem] gap-2">
        <input ref={nameRef} className={inputClass} placeholder="Food or meal" aria-label="Food or meal" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        <input ref={kcalRef} className={cx(inputClass, 'tnum')} inputMode="decimal" placeholder="kcal" aria-label="Calories (kcal)" value={kcal} onChange={(e) => setKcal(e.target.value.slice(0, 6))} />
        <input className={cx(inputClass, 'tnum')} inputMode="decimal" placeholder="protein g" aria-label="Protein (g)" value={protein} onChange={(e) => setProtein(e.target.value.slice(0, 5))} />
      </div>
      <AnimatePresence initial={false}>
        {more && (
          <motion.div
            key="more"
            className="grid grid-cols-3 gap-2"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={spring.snappy}
          >
            {MACROS.map((m) => (
              <input
                key={m.key}
                className={cx(inputClass, 'tnum')}
                inputMode="decimal"
                placeholder={`${m.label} g`}
                aria-label={`${m.label} (g)`}
                value={extra[m.key]}
                onChange={(e) => setExtra({ ...extra, [m.key]: e.target.value.slice(0, 5) })}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      {error && (
        <p role="alert" className="text-xs text-rose-700">
          {error}
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-expanded={more}
          onClick={() => setMore(!more)}
          className="flex min-h-9 items-center gap-1 text-[13px] text-ink-soft hover:text-ink"
        >
          <motion.span animate={{ rotate: more ? 180 : 0 }} transition={spring.snappy} className="grid">
            <ChevronDown className="size-4" aria-hidden />
          </motion.span>
          Carbs, fat, fibre
        </button>
        <Button type="submit" variant="primary" size="sm" icon={Plus}>
          Add
        </Button>
      </div>
    </form>
  );
});
