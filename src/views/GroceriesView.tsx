import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, type PanInfo } from 'motion/react';
import { ListPlus, Pencil, Plus, ShoppingBasket, ShoppingCart, Trash2, Utensils, X } from 'lucide-react';
import { GROCERY_CATEGORIES, MEAL_SLOTS } from '../config';
import { addDays, formatWeekdayLong, formatWeekdayShort, startOfWeek, weekdayIndex } from '../lib/date';
import { cx } from '../lib/format';
import { guessCategory, parseGroceryLine, recipeFor, splitIngredients } from '../lib/groceries';
import { ease, spring } from '../motion/tokens';
import { useReduceMotion } from '../motion/reduced-motion';
import { useStore } from '../state/store';
import type { GroceryCategory, GroceryItem } from '../types';
import { CheckMark } from '../components/motion/Check';
import { Dialog, useDialog } from '../components/motion/Dialog';
import { Segmented } from '../components/motion/Segmented';
import { useToast } from '../components/motion/Toast';
import { useSlideDirection } from '../components/WeekStrip';
import { Button, Card, EmptyState, IconButton, inputClass, selectClass, selectStyle } from '../components/ui/primitives';
import type { ViewProps } from './types';

type Row = { kind: 'header'; key: string; label: string; count: number } | { kind: 'item'; key: string; item: GroceryItem };
type CategoryChoice = GroceryCategory | 'auto';

export function GroceriesView({ date, today }: ViewProps) {
  const send = useSendIngredients();
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <GroceryList />
      <MealPlanCard date={date} today={today} send={send} />
      {send.dialog}
      {/* Room for the fixed quick-add bar on phones */}
      <div className="h-16 md:hidden" aria-hidden />
    </div>
  );
}

/* ---------- Adding items ---------- */

function useAddGrocery() {
  const { actions } = useStore();
  return (raw: string, category: CategoryChoice) => {
    const { name, qty } = parseGroceryLine(raw);
    if (!name) return;
    actions.addGrocery({ name, qty, category: category === 'auto' ? guessCategory(name) : category });
  };
}

function CategorySelect({ value, onChange, className }: { value: CategoryChoice; onChange: (c: CategoryChoice) => void; className?: string }) {
  return (
    <select className={cx(selectClass, className)} style={selectStyle} value={value} onChange={(e) => onChange(e.target.value as CategoryChoice)} aria-label="Category">
      <option value="auto">Auto</option>
      {GROCERY_CATEGORIES.map((c) => (
        <option key={c}>{c}</option>
      ))}
    </select>
  );
}

function AddButton({ disabled }: { disabled: boolean }) {
  return (
    <button
      type="submit"
      aria-label="Add item"
      title="Add item"
      disabled={disabled}
      className="press grid size-11 shrink-0 place-items-center rounded-full bg-ink text-on-ink hover:bg-ink-soft disabled:cursor-not-allowed disabled:opacity-40 md:size-10"
    >
      <Plus className="size-4" strokeWidth={2.25} aria-hidden />
    </button>
  );
}

/**
 * Phones get the quick-add as a bar fixed to the bottom edge (thumb zone),
 * padded for the home indicator. It publishes its height as --bottom-bar-h so
 * the rest timer and other floating UI sit above it.
 */
function MobileQuickAdd() {
  const add = useAddGrocery();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CategoryChoice>('auto');
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => root.style.setProperty('--bottom-bar-h', mq.matches ? `${el.offsetHeight}px` : '0px');
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    mq.addEventListener('change', update);
    return () => {
      ro.disconnect();
      mq.removeEventListener('change', update);
      root.style.removeProperty('--bottom-bar-h');
    };
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    add(name, category);
    setName('');
  };

  return createPortal(
    <motion.form
      ref={ref}
      onSubmit={submit}
      initial={{ y: '100%' }}
      animate={{ y: 0, transition: spring.standard }}
      className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 border-t border-line bg-canvas/95 pt-2.5 pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.625rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] backdrop-blur-md md:hidden"
      aria-label="Quick add grocery"
    >
      <input
        className={cx(inputClass, 'h-11 min-w-0 flex-1 rounded-full px-4')}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Add to list, e.g. 2 avocados"
        aria-label="Item to add"
        enterKeyHint="done"
        autoComplete="off"
      />
      <CategorySelect value={category} onChange={setCategory} className="h-11 w-[6.5rem] shrink-0 rounded-full" />
      <AddButton disabled={!name.trim()} />
    </motion.form>,
    document.body,
  );
}

/* ---------- Shopping list ---------- */

function GroceryList() {
  const { data, actions } = useStore();
  const add = useAddGrocery();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CategoryChoice>('auto');
  const [filter, setFilter] = useState<'open' | 'all'>('all');
  const inputRef = useRef<HTMLInputElement>(null);

  const items = data.groceryItems;
  const open = items.filter((g) => !g.done);
  const done = items.filter((g) => g.done);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    add(name, category);
    setName('');
    inputRef.current?.focus();
  };

  const rows: Row[] = [];
  for (const cat of GROCERY_CATEGORIES) {
    const list = open.filter((g) => g.category === cat);
    if (!list.length) continue;
    rows.push({ kind: 'header', key: `h-${cat}`, label: cat, count: list.length });
    for (const item of list) rows.push({ kind: 'item', key: item.id, item });
  }
  if (filter === 'all' && done.length) {
    rows.push({ kind: 'header', key: 'h-cart', label: 'In the cart', count: done.length });
    for (const item of done) rows.push({ kind: 'item', key: item.id, item });
  }

  return (
    <Card
      title="Shopping list"
      icon={ShoppingBasket}
      subtitle={`${open.length} to get`}
      action={
        done.length > 0 && (
          <Button size="sm" variant="ghost" icon={Trash2} onClick={actions.clearCheckedGroceries}>
            Clear {done.length}
          </Button>
        )
      }
    >
      <form onSubmit={submit} className="flex gap-2 max-md:hidden">
        <input
          ref={inputRef}
          className={cx(inputClass, 'min-w-0 flex-1')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Quick add, e.g. 2 avocados"
          aria-label="Item to add"
        />
        <div className="w-[7.5rem] shrink-0">
          <CategorySelect value={category} onChange={setCategory} />
        </div>
        <AddButton disabled={!name.trim()} />
      </form>
      <MobileQuickAdd />

      <div className="mb-1 md:mt-4">
        <Segmented
          ariaLabel="Show"
          size="xs"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: `All (${items.length})` },
            { value: 'open', label: `To get (${open.length})` },
          ]}
        />
      </div>

      {items.length === 0 ? (
        <div className="mt-3">
          <EmptyState icon={ShoppingCart} title="Your list is empty">
            Add items, or send a meal’s ingredients from the plan.
          </EmptyState>
        </div>
      ) : (
        <ul className="relative -mx-2">
          {/* popLayout: leaving rows step out of the flow at once and the rest glide (FLIP) into place. */}
          <AnimatePresence mode="popLayout" initial={false}>
            {rows.map((row) =>
              row.kind === 'header' ? (
                <motion.li
                  key={row.key}
                  layout="position"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                  transition={spring.standard}
                  className="flex items-center justify-between px-2 pt-4 pb-1 text-xs font-medium text-muted"
                >
                  <span className="uppercase">{row.label}</span>
                  <span className="tnum">{row.count}</span>
                </motion.li>
              ) : (
                <motion.li
                  key={row.key}
                  layout="position"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.12 } }}
                  transition={spring.standard}
                  className="group flex items-center rounded-xl hover:bg-subtle/70"
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={row.item.done}
                    onClick={() => actions.toggleGrocery(row.item.id)}
                    className="press flex min-h-11 min-w-0 flex-1 items-center gap-3 px-2 py-2 text-left"
                  >
                    <CheckMark checked={row.item.done} />
                    <span className={cx('truncate text-[14.5px]', row.item.done && 'text-muted line-through decoration-line-strong')}>
                      {row.item.name}
                    </span>
                    {row.item.qty && <span className="shrink-0 text-[13px] text-muted">{row.item.qty}</span>}
                  </button>
                  <IconButton
                    icon={X}
                    label={`Remove ${row.item.name}`}
                    size="sm"
                    subtle
                    onClick={() => actions.removeGrocery(row.item.id)}
                    className="mr-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                  />
                </motion.li>
              ),
            )}
          </AnimatePresence>
          {filter === 'open' && open.length === 0 && <li className="px-2 py-4 text-sm text-muted">All done. Everything is in the cart.</li>}
        </ul>
      )}
    </Card>
  );
}

/* ---------- Send ingredients to Groceries ---------- */

type Sender = ReturnType<typeof useSendIngredients>;

/**
 * One tap adds a dish's remembered ingredients (skipping what's already on the
 * list) and offers Undo. A dish with no ingredients yet opens a small editor
 * that remembers them for next time.
 */
function useSendIngredients() {
  const { data, actions } = useStore();
  const toast = useToast();
  const dialog = useDialog();
  const [dish, setDish] = useState<string | null>(null);

  const addFor = (dishName: string, list: string[]) => {
    const ids = actions.addGroceries(
      list.map((n) => {
        const { name, qty } = parseGroceryLine(n);
        return { name, qty, category: guessCategory(name) };
      }),
      data.groceryItems,
    );
    if (ids.length === 0) {
      toast({ message: 'Already on your list', detail: `Everything for ${dishName} is there.` });
    } else {
      toast({
        message: `Added ${ids.length} ingredient${ids.length === 1 ? '' : 's'} to Groceries`,
        detail: dishName,
        action: { label: 'Undo', onClick: () => actions.removeGroceries(ids) },
      });
    }
  };

  const send = (dishName: string, e: MouseEvent<HTMLElement>) => {
    const list = recipeFor(data.recipes, dishName);
    if (list.length === 0) {
      setDish(dishName);
      dialog.open(e);
      return;
    }
    addFor(dishName, list);
  };

  const edit = (dishName: string, e: MouseEvent<HTMLElement>) => {
    setDish(dishName);
    dialog.open(e);
  };

  const element = (
    <Dialog dialog={dialog} title={dish ? `Ingredients for ${dish}` : 'Ingredients'} description="One per line. They're remembered for this dish.">
      {dish && (
        <IngredientsForm
          key={dish}
          initial={recipeFor(data.recipes, dish)}
          onCancel={dialog.close}
          onSave={(list, alsoSend) => {
            actions.setRecipe(dish, list);
            if (alsoSend && list.length) addFor(dish, list);
            dialog.close();
          }}
        />
      )}
    </Dialog>
  );

  return { send, edit, recipes: data.recipes, dialog: element };
}

function IngredientsForm({ initial, onSave, onCancel }: { initial: string[]; onSave: (list: string[], alsoSend: boolean) => void; onCancel: () => void }) {
  const [text, setText] = useState(initial.join('\n'));
  const list = splitIngredients(text);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(list, true);
      }}
      className="space-y-3"
    >
      <textarea
        data-autofocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        aria-label="Ingredients, one per line"
        placeholder={'Paneer\nBell peppers\n2 onions'}
        className={cx(inputClass, 'h-auto py-2.5 leading-relaxed')}
      />
      <div className="flex flex-wrap justify-end gap-2">
        <Button onClick={onCancel}>Cancel</Button>
        <Button onClick={() => onSave(list, false)}>Save only</Button>
        <Button type="submit" variant="primary" icon={ListPlus} disabled={!list.length}>
          Save & send {list.length ? `(${list.length})` : ''}
        </Button>
      </div>
    </form>
  );
}

/* ---------- Meal plan ---------- */

function MealPlanCard({ date, today, send }: { date: string; today: string; send: Sender }) {
  const { data } = useStore();
  const planned = data.mealPlan.reduce((n, d) => n + MEAL_SLOTS.filter((s) => d[s.id].trim()).length, 0);
  return (
    <Card title="Weekly meal plan" icon={Utensils} subtitle={`${planned} of 28 planned`} bodyClassName="px-3 pb-3 sm:px-5 sm:pb-5">
      <div className="max-md:hidden">
        <MealTable date={date} today={today} send={send} />
      </div>
      <div className="md:hidden">
        <MealDayPager date={date} today={today} send={send} />
      </div>
      <p className="mt-3 px-1 text-xs text-muted">Tap a meal to edit it. Send to list adds its ingredients to your shopping list, skipping anything already there.</p>
    </Card>
  );
}

function MealTable({ date, today, send }: { date: string; today: string; send: Sender }) {
  const { data, actions } = useStore();
  const selectedIdx = weekdayIndex(date);
  const todayIdx = startOfWeek(date) === startOfWeek(today) ? weekdayIndex(today) : -1;
  const monday = startOfWeek(date);
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <table className="w-full table-fixed border-collapse text-[13.5px]">
        <thead>
          <tr className="bg-subtle/60 text-left text-xs text-muted">
            <th className="w-[4.75rem] px-3 py-2 font-medium">Day</th>
            {MEAL_SLOTS.map((s) => (
              <th key={s.id} className="px-2 py-2 font-medium">
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.mealPlan.map((day, i) => (
            <tr key={i} className={cx('border-t border-line', i === selectedIdx && 'bg-sand-50/60')}>
              <th scope="row" className="px-3 py-1.5 text-left align-top font-medium">
                <span className="block pt-1.5">{formatWeekdayShort(addDays(monday, i))}</span>
                {i === todayIdx && <span className="block text-[11px] font-normal text-muted">Today</span>}
              </th>
              {MEAL_SLOTS.map((s) => (
                <td key={s.id} className="group/cell p-1 align-top">
                  <div className="flex items-start gap-0.5">
                    <MealCell value={day[s.id]} label={`${formatWeekdayLong(addDays(monday, i))} ${s.label}`} onSave={(v) => actions.setMeal(i, s.id, v)} />
                    {day[s.id].trim() && (
                      <IconButton
                        icon={ListPlus}
                        label={`Send ingredients for ${day[s.id]} to Groceries`}
                        size="sm"
                        subtle
                        onClick={(e) => send.send(day[s.id], e)}
                        className="mt-0.5 opacity-0 group-hover/cell:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                      />
                    )}
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Phones: a Mon–Sun pill switcher (shared layoutId glide) over one day's meals.
 * Swipe the day sideways to move between days; it rubber-bands at the edges
 * and the new day slides in from the direction you went.
 */
function MealDayPager({ date, today, send }: { date: string; today: string; send: Sender }) {
  const { data, actions } = useStore();
  const reduce = useReduceMotion();
  const monday = startOfWeek(date);
  const todayIdx = startOfWeek(today) === monday ? weekdayIndex(today) : -1;
  const [day, setDay] = useState(weekdayIndex(date));
  const dir = useSlideDirection(day) * (reduce ? 0 : 1);
  const gid = useId();
  const meals = data.mealPlan[day];

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if ((info.offset.x < -60 || info.velocity.x < -500) && day < 6) setDay(day + 1);
    else if ((info.offset.x > 60 || info.velocity.x > 500) && day > 0) setDay(day - 1);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' && day < 6) setDay(day + 1);
    if (e.key === 'ArrowLeft' && day > 0) setDay(day - 1);
  };

  return (
    <div>
      <div role="tablist" aria-label="Day" onKeyDown={onKeyDown} className="grid grid-cols-7 gap-1 rounded-2xl bg-subtle p-1">
        {Array.from({ length: 7 }, (_, i) => {
          const active = i === day;
          return (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={formatWeekdayLong(addDays(monday, i))}
              tabIndex={active ? 0 : -1}
              onClick={() => setDay(i)}
              className={cx('press relative z-0 flex h-12 flex-col items-center justify-center rounded-xl text-[12.5px] font-semibold', active ? 'text-on-pill' : 'text-muted')}
            >
              {active && <motion.span layoutId={`${gid}-day`} className="absolute inset-0 -z-10 rounded-xl bg-white shadow-card" transition={spring.snappy} />}
              {formatWeekdayShort(addDays(monday, i))}
              <span className={cx('mt-0.5 size-1 rounded-full', i === todayIdx ? (active ? 'bg-on-pill' : 'bg-ink') : 'bg-transparent')} aria-hidden />
            </button>
          );
        })}
      </div>

      <div className="relative mt-3 overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={day}
            custom={dir}
            role="tabpanel"
            aria-label={`${formatWeekdayLong(addDays(monday, day))} meals`}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.18}
            onDragEnd={onDragEnd}
            initial={{ opacity: 0, x: dir * 40 }}
            animate={{ opacity: 1, x: 0, transition: { x: spring.standard, opacity: { duration: 0.16 } } }}
            exit={{ opacity: 0, x: dir * -40, transition: { duration: 0.12, ease: ease.accelerate } }}
            className="space-y-2"
          >
            <p className="px-1 text-[13px] font-semibold">
              {formatWeekdayLong(addDays(monday, day))}
              {day === todayIdx && <span className="ml-1.5 font-normal text-muted">Today</span>}
            </p>
            {MEAL_SLOTS.map((s) => {
              const dish = meals[s.id];
              const ingredients = dish.trim() ? recipeFor(send.recipes, dish) : [];
              return (
                <div key={s.id} className="rounded-xl border border-line p-2">
                  <p className="px-2 pt-0.5 text-[11px] font-medium text-muted uppercase">{s.label}</p>
                  <MealCell value={dish} label={`${formatWeekdayLong(addDays(monday, day))} ${s.label}`} onSave={(v) => actions.setMeal(day, s.id, v)} />
                  {dish.trim() && (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 px-2 pb-1">
                      {ingredients.slice(0, 4).map((ing) => (
                        <span key={ing} className="rounded-full bg-subtle px-2 py-0.5 text-[11.5px] text-ink-soft">
                          {ing}
                        </span>
                      ))}
                      {ingredients.length > 4 && <span className="text-[11.5px] text-muted">+{ingredients.length - 4}</span>}
                      <span className="ml-auto flex gap-1">
                        <IconButton icon={Pencil} label={`Edit ingredients for ${dish}`} size="sm" subtle onClick={(e) => send.edit(dish, e)} />
                        <Button size="sm" icon={ListPlus} onClick={(e) => send.send(dish, e)}>
                          {ingredients.length ? 'Send to list' : 'Add ingredients'}
                        </Button>
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function MealCell({ value, label, onSave }: { value: string; label: string; onSave: (v: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const btnRef = useRef<HTMLButtonElement>(null);

  const start = () => {
    setDraft(value);
    setEditing(true);
  };
  const commit = () => {
    if (draft.trim() !== value) onSave(draft.trim());
    setEditing(false);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
      requestAnimationFrame(() => btnRef.current?.focus());
    }
    if (e.key === 'Escape') {
      e.stopPropagation();
      setEditing(false);
      requestAnimationFrame(() => btnRef.current?.focus());
    }
  };

  if (editing) {
    return (
      <input
        autoFocus
        value={draft}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={onKeyDown}
        aria-label={label}
        enterKeyHint="done"
        className="h-auto min-h-9 w-full min-w-0 flex-1 rounded-lg border border-ink-soft bg-field px-2 py-1.5 ring-3 ring-ink/8 outline-none"
      />
    );
  }
  return (
    <button
      ref={btnRef}
      type="button"
      onClick={start}
      aria-label={`${label}: ${value || 'empty'}. Edit`}
      className={cx(
        'press block min-h-9 w-full min-w-0 flex-1 rounded-lg px-2 py-1.5 text-left leading-snug break-words hover:bg-field hover:ring-1 hover:ring-line',
        !value && 'text-muted/70',
      )}
    >
      {value || (
        <span className="flex items-center gap-1 text-xs">
          <Plus className="size-3" aria-hidden />
          Add
        </span>
      )}
    </button>
  );
}
