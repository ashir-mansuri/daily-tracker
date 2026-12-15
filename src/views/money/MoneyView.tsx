import { useState, type FormEvent, type Ref } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Plus, Receipt, TrendingDown, TrendingUp, Wallet, X } from 'lucide-react';
import { BILL_CATEGORIES, SPEND_CATEGORIES } from '../../config';
import { convert, parseAmount } from '../../lib/currency';
import { addDays, formatMedium, formatShort, weekDates } from '../../lib/date';
import { cx } from '../../lib/format';
import { billStatus, monthlyEquivalent, spendByDay, type BillStatus } from '../../lib/selectors';
import { ease, spring } from '../../motion/tokens';
import { useReduceMotion } from '../../motion/reduced-motion';
import { useStore } from '../../state/store';
import { useMoney, type Money } from '../../state/useMoney';
import type { Bill, BillCategory, CurrencyCode, SpendCategory } from '../../types';
import { CheckMark } from '../../components/motion/Check';
import { Toggle } from '../../components/motion/Toggle';
import { Dialog, useDialog } from '../../components/motion/Dialog';
import { RollingNumber } from '../../components/motion/RollingNumber';
import { Segmented } from '../../components/motion/Segmented';
import { useSlideDirection } from '../../components/WeekStrip';
import { CurrencyBadge, MoneyInput } from '../../components/ui/money';
import { Button, Card, EmptyState, Field, IconButton, inputClass, Pill, selectClass, selectStyle, Stat } from '../../components/ui/primitives';
import type { ViewProps } from '../types';
import { SpendingChart } from './SpendingChart';

type BillFilter = 'all' | 'bills' | 'subs';

function dueLabel(s: BillStatus): { text: string; tone: 'sage' | 'rose' | 'sand' | 'stone' } {
  if (s.state === 'paid') return { text: `Paid · next ${formatShort(s.nextDue)}`, tone: 'sage' };
  if (s.state === 'overdue') return { text: `Overdue · ${formatShort(s.nextDue)}`, tone: 'rose' };
  if (s.state === 'due-soon') {
    const text =
      s.daysUntil === 0
        ? 'Due today'
        : s.daysUntil === 1
          ? 'Due tomorrow'
          : s.daysUntil < 7
            ? `Due in ${s.daysUntil} days`
            : `Due ${formatShort(s.nextDue)}`;
    return { text, tone: 'sand' };
  }
  return { text: `Due ${formatShort(s.nextDue)}`, tone: 'stone' };
}

export function MoneyView({ date, setDate, today }: ViewProps) {
  const { data, actions } = useStore();
  const money = useMoney();
  const [filter, setFilter] = useState<BillFilter>('all');
  const addDialog = useDialog();

  /* ----- Bills (summed in the display currency) ----- */
  const withStatus = data.bills
    .map((b) => ({ bill: b, status: billStatus(b, today) }))
    .sort((a, b) => a.status.nextDue.localeCompare(b.status.nextDue) || a.bill.name.localeCompare(b.bill.name));
  const filtered = withStatus.filter(({ bill }) =>
    filter === 'all' ? true : filter === 'subs' ? bill.category === 'Subscriptions' : bill.category !== 'Subscriptions',
  );
  const monthly = Math.round(data.bills.reduce((n, b) => n + money.toDisplay(monthlyEquivalent(b), b.currency), 0));
  const dueSoon = withStatus.filter(({ status }) => !status.paid && status.daysUntil <= 7);
  const dueSoonTotal = Math.round(dueSoon.reduce((n, { bill }) => n + money.toDisplay(bill.amount, bill.currency), 0));
  const monthlyBills = withStatus.filter(({ bill }) => bill.cadence === 'monthly');
  const paidThisMonth = monthlyBills.filter(({ status }) => status.paid).length;
  const foreignCount = data.bills.filter((b) => money.isForeign(b.currency)).length + data.weeklySpend.filter((s) => money.isForeign(s.currency)).length;

  /* ----- Spending ----- */
  const week = weekDates(date);
  const totals = spendByDay(data, week);
  const weekTotal = Math.round(totals.reduce((a, b) => a + b, 0));
  const prevTotal = spendByDay(data, weekDates(addDays(date, -7))).reduce((a, b) => a + b, 0);
  const change = prevTotal ? Math.round(((weekTotal - prevTotal) / prevTotal) * 100) : null;
  const daysElapsed = week.filter((d) => d <= today).length || 7;
  const budget = convert(data.prefs.dailySpendBudget, data.prefs.budgetCurrency, money.display, money.rates);

  return (
    <div className="space-y-5">
      {/* KPI cards: 2 × 2 on phones, one row from lg */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Monthly recurring" foot={`${data.bills.length} bills & subscriptions`}>
          <RollingNumber value={monthly} format={money.rollingFormat} locale={money.locale} />
        </Stat>
        <Stat label="Due in next 7 days" foot={dueSoon.length ? `${dueSoon.length} unpaid` : 'All clear'}>
          <RollingNumber value={dueSoonTotal} format={money.rollingFormat} locale={money.locale} />
        </Stat>
        <Stat
          label="Spent this week"
          foot={
            change === null ? (
              'No spending last week'
            ) : change === 0 ? (
              'About the same as last week'
            ) : (
              <span className="flex items-center gap-1">
                {change > 0 ? <TrendingUp className="size-3.5 shrink-0" aria-hidden /> : <TrendingDown className="size-3.5 shrink-0" aria-hidden />}
                {Math.abs(change)}% {change > 0 ? 'more' : 'less'} than last week
              </span>
            )
          }
        >
          <RollingNumber value={weekTotal} format={money.rollingFormat} locale={money.locale} />
        </Stat>
        <Stat label="Paid this month" foot="monthly bills">
          <RollingNumber value={paidThisMonth} />
          <span className="text-base font-normal text-muted"> / {monthlyBills.length}</span>
        </Stat>
      </div>
      {foreignCount > 0 && (
        <p className="-mt-2 px-1 text-xs text-muted">
          Totals in {money.display}. {foreignCount} {foreignCount === 1 ? 'item is' : 'items are'} in other currencies, converted at your
          rates in Settings.
        </p>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
        {/* ---------- Bills ---------- */}
        <Card
          title="Bills & subscriptions"
          icon={Receipt}
          className="order-2 xl:order-none"
          action={
            <Button size="sm" icon={Plus} onClick={(e) => addDialog.open(e)}>
              Add bill
            </Button>
          }
          bodyClassName="px-2 pb-3 sm:px-3"
        >
          <div className="px-2 pb-2">
            <Segmented<BillFilter>
              ariaLabel="Filter bills"
              size="xs"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'All' },
                { value: 'bills', label: 'Bills' },
                { value: 'subs', label: 'Subscriptions' },
              ]}
            />
          </div>
          {filtered.length === 0 ? (
            <div className="px-2">
              <EmptyState icon={Receipt} title="No bills here yet">
                Add rent, utilities or subscriptions to see what's due.
              </EmptyState>
            </div>
          ) : (
            <ul className="relative">
              <AnimatePresence mode="popLayout" initial={false}>
                {filtered.map(({ bill, status }) => (
                  <BillRow
                    key={bill.id}
                    bill={bill}
                    status={status}
                    money={money}
                    onTogglePaid={() => actions.toggleBillPaid(bill.id, today)}
                    onRemove={() => actions.removeBill(bill.id)}
                  />
                ))}
              </AnimatePresence>
            </ul>
          )}
        </Card>

        {/* ---------- Weekly spending (first on phones) ---------- */}
        <Card
          title="Weekly spending"
          icon={Wallet}
          className="order-1 xl:order-none"
          subtitle={`${formatShort(week[0])} – ${formatShort(week[6])}`}
          action={
            <div className="flex items-center gap-1">
              <IconButton icon={ChevronLeft} label="Previous week" size="sm" subtle onClick={() => setDate(addDays(date, -7))} />
              <IconButton icon={ChevronRight} label="Next week" size="sm" subtle onClick={() => setDate(addDays(date, 7))} />
            </div>
          }
        >
          <div className="mb-5 flex flex-wrap items-end gap-x-6 gap-y-2">
            <div>
              <p className="text-xs text-muted">Week total</p>
              <p className="stat-num text-[26px] leading-tight font-semibold tracking-[-0.02em]">
                <RollingNumber value={weekTotal} format={money.rollingFormat} locale={money.locale} />
              </p>
            </div>
            <div>
              <p className="text-xs text-muted">Daily average</p>
              <p className="tnum text-[17px] font-medium">{money.fmt(weekTotal / daysElapsed)}</p>
            </div>
            <p className="ml-auto text-xs text-muted sm:hidden">Tap a day for details</p>
          </div>
          <SpendingChart
            dates={week}
            totals={totals}
            entries={data.weeklySpend}
            budget={budget}
            selected={date}
            today={today}
            money={money}
            onSelect={setDate}
          />
          <SpendLog date={date} money={money} />
        </Card>
      </div>

      <Dialog dialog={addDialog} title="Add bill or subscription">
        <AddBillForm
          defaultCurrency={money.display}
          onCancel={addDialog.close}
          onSubmit={(b) => {
            actions.addBill(b, today);
            addDialog.close();
          }}
        />
      </Dialog>
    </div>
  );
}

function BillRow({
  bill,
  status,
  money,
  onTogglePaid,
  onRemove,
  ref,
}: {
  bill: Bill;
  status: BillStatus;
  money: Money;
  onTogglePaid: () => void;
  onRemove: () => void;
  ref?: Ref<HTMLLIElement>;
}) {
  const cat = BILL_CATEGORIES[bill.category];
  const Icon = cat.icon;
  const due = dueLabel(status);
  const foreign = money.isForeign(bill.currency);
  return (
    <motion.li
      ref={ref}
      layout="position"
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      transition={spring.standard}
      className="group flex items-center gap-1 rounded-xl hover:bg-subtle/60"
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={status.paid}
        aria-label={`${bill.name}, ${money.fmtIn(bill.amount, bill.currency)}${foreign ? ` (about ${money.fmt(money.toDisplay(bill.amount, bill.currency))})` : ''}, ${due.text}. Mark ${status.paid ? 'unpaid' : 'paid'} for ${formatShort(status.occurrence)}`}
        onClick={onTogglePaid}
        className="press flex min-w-0 flex-1 items-center gap-3 px-2 py-2.5 text-left"
      >
        <span className="hidden size-9 shrink-0 place-items-center rounded-xl bg-subtle text-ink-soft min-[400px]:grid">
          <Icon className="size-4" strokeWidth={1.75} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className={cx('block truncate text-[14.5px] font-medium', status.paid && 'text-muted')}>{bill.name}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <Pill tone={due.tone}>{due.text}</Pill>
            <span className="text-xs text-muted">
              {bill.cadence === 'monthly' ? 'Monthly' : 'Yearly'}
              {bill.autopay && ' · Autopay'}
            </span>
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end">
          <span className={cx('tnum flex items-center gap-1.5 text-[14.5px] font-semibold', status.paid && 'text-muted')}>
            {foreign && <CurrencyBadge code={bill.currency} />}
            {money.fmtIn(bill.amount, bill.currency)}
          </span>
          {foreign && <span className="tnum text-[11.5px] text-muted">≈ {money.fmt(money.toDisplay(bill.amount, bill.currency))}</span>}
        </span>
        <CheckMark checked={status.paid} size={22} />
      </button>
      <IconButton
        icon={X}
        label={`Delete ${bill.name}`}
        size="sm"
        subtle
        onClick={onRemove}
        className="mr-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
      />
    </motion.li>
  );
}

/** Log form + the selected day's breakdown, which slides in when a bar is tapped. */
function SpendLog({ date, money }: { date: string; money: Money }) {
  const { data, actions } = useStore();
  const reduce = useReduceMotion();
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(money.display);
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState<SpendCategory>('Groceries');
  // A new display currency becomes the default for new entries.
  const [shownDisplay, setShownDisplay] = useState(money.display);
  if (shownDisplay !== money.display) {
    setShownDisplay(money.display);
    setCurrency(money.display);
  }
  const entries = data.weeklySpend.filter((e) => e.date === date);
  const converted = entries.map((e) => ({ e, v: money.toDisplay(e.amount, e.currency) }));
  const dayTotal = converted.reduce((n, x) => n + x.v, 0);
  const value = parseAmount(amount);
  const dir = useSlideDirection(date) * (reduce ? 0 : 1);

  const byCategory = Object.entries(
    converted.reduce<Record<string, number>>((acc, { e, v }) => ({ ...acc, [e.category]: (acc[e.category] ?? 0) + v }), {}),
  ).sort((a, b) => b[1] - a[1]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!value || value <= 0) return;
    actions.addSpend({ date, amount: value, currency, label: label.trim() || category, category });
    setAmount('');
    setLabel('');
  };

  return (
    <div className="mt-5 border-t border-line pt-4">
      <div className="relative overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={date}
            custom={dir}
            initial={{ opacity: 0, x: dir * 24 }}
            animate={{ opacity: 1, x: 0, transition: { x: spring.standard, opacity: { duration: 0.18 } } }}
            exit={{ opacity: 0, x: dir * -24, transition: { duration: 0.12, ease: ease.accelerate } }}
          >
            <div className="mb-2 flex items-baseline justify-between">
              <h3 className="text-[14px] font-semibold">{formatMedium(date)}</h3>
              <span className="tnum text-[14px] font-semibold">{money.fmt(dayTotal)}</span>
            </div>
            {byCategory.length > 0 && (
              <ul className="mb-3 space-y-1.5" aria-label="By category">
                {byCategory.map(([cat, v]) => (
                  <li key={cat} className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-2 text-xs">
                    <span className="truncate text-ink-soft">{cat}</span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-subtle">
                      <motion.span
                        className="block h-full rounded-full bg-ink-soft"
                        initial={{ x: '-100%' }}
                        animate={{ x: `${(v / dayTotal) * 100 - 100}%` }}
                        transition={spring.standard}
                      />
                    </span>
                    <span className="tnum text-muted">{money.fmt(v)}</span>
                  </li>
                ))}
              </ul>
            )}
            <ul>
              <AnimatePresence initial={false}>
                {converted.map(({ e, v }) => {
                  const Icon = SPEND_CATEGORIES[e.category].icon;
                  const foreign = money.isForeign(e.currency);
                  return (
                    <motion.li
                      key={e.id}
                      layout="position"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, transition: { duration: 0.12 } }}
                      transition={spring.standard}
                      className="group flex items-center gap-3 rounded-xl px-1 py-1.5"
                    >
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-subtle text-ink-soft">
                        <Icon className="size-3.5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px]">{e.label}</span>
                        <span className="block text-[11.5px] text-muted">{e.category}</span>
                      </span>
                      <span className="flex flex-col items-end">
                        <span className="tnum flex items-center gap-1.5 text-[13.5px] font-medium">
                          {foreign && <CurrencyBadge code={e.currency} />}
                          {money.fmtIn(e.amount, e.currency)}
                        </span>
                        {foreign && <span className="tnum text-[11px] text-muted">≈ {money.fmt(v)}</span>}
                      </span>
                      <IconButton
                        icon={X}
                        label={`Delete ${e.label}`}
                        size="sm"
                        subtle
                        onClick={() => actions.removeSpend(e.id)}
                        className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                      />
                    </motion.li>
                  );
                })}
              </AnimatePresence>
              {entries.length === 0 && <li className="py-1 text-sm text-muted">Nothing logged for this day.</li>}
            </ul>
          </motion.div>
        </AnimatePresence>
      </div>

      <form onSubmit={submit} className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-[10rem_minmax(0,1fr)_8.5rem_auto]">
        <MoneyInput amount={amount} onAmount={setAmount} currency={currency} onCurrency={setCurrency} className="col-span-2 sm:col-span-1" />
        <input
          className={cx(inputClass, 'col-span-2 sm:col-span-1')}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="What for?"
          aria-label="Description"
        />
        <select className={selectClass} style={selectStyle} value={category} onChange={(e) => setCategory(e.target.value as SpendCategory)} aria-label="Category">
          {Object.keys(SPEND_CATEGORIES).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <Button type="submit" variant="primary" icon={Plus} disabled={!value}>
          Log
        </Button>
      </form>
    </div>
  );
}

function AddBillForm({
  defaultCurrency,
  onSubmit,
  onCancel,
}: {
  defaultCurrency: CurrencyCode;
  onSubmit: (b: Omit<Bill, 'id' | 'paidCycles'>) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [cadence, setCadence] = useState<Bill['cadence']>('monthly');
  const [dueDay, setDueDay] = useState(1);
  const [dueMonth, setDueMonth] = useState(1);
  const [category, setCategory] = useState<BillCategory>('Subscriptions');
  const [autopay, setAutopay] = useState(false);
  const [error, setError] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = parseAmount(amount);
    if (!name.trim()) return setError('Name the bill.');
    if (!value || value <= 0) return setError('Enter an amount above zero.');
    onSubmit({
      name: name.trim(),
      amount: value,
      currency,
      cadence,
      dueDay,
      dueMonth: cadence === 'yearly' ? dueMonth : undefined,
      category,
      autopay,
    });
  };

  const months = Array.from({ length: 12 }, (_, i) => new Date(2026, i, 1).toLocaleDateString('en-IN', { month: 'long' }));

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Name" error={error}>
        <input data-autofocus className={inputClass} value={name} onChange={(e) => (setName(e.target.value), setError(''))} placeholder="e.g. Water bill" />
      </Field>
      <div>
        <span className="mb-1.5 block text-[13px] font-medium text-ink-soft">Amount</span>
        <MoneyInput amount={amount} onAmount={(v) => (setAmount(v), setError(''))} currency={currency} onCurrency={setCurrency} />
      </div>
      <div>
        <span className="mb-1.5 block text-[13px] font-medium text-ink-soft">Repeats</span>
        <Segmented<Bill['cadence']>
          ariaLabel="Repeats"
          value={cadence}
          onChange={setCadence}
          options={[
            { value: 'monthly', label: 'Monthly' },
            { value: 'yearly', label: 'Yearly' },
          ]}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Due day">
          <select className={selectClass} style={selectStyle} value={dueDay} onChange={(e) => setDueDay(Number(e.target.value))}>
            {Array.from({ length: 31 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </Field>
        {cadence === 'yearly' ? (
          <Field label="Month">
            <select className={selectClass} style={selectStyle} value={dueMonth} onChange={(e) => setDueMonth(Number(e.target.value))}>
              {months.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <Field label="Category">
            <select className={selectClass} style={selectStyle} value={category} onChange={(e) => setCategory(e.target.value as BillCategory)}>
              {Object.keys(BILL_CATEGORIES).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
        )}
      </div>
      {cadence === 'yearly' && (
        <Field label="Category">
          <select className={selectClass} style={selectStyle} value={category} onChange={(e) => setCategory(e.target.value as BillCategory)}>
            {Object.keys(BILL_CATEGORIES).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={autopay}
        onClick={() => setAutopay((a) => !a)}
        className="flex w-full items-center justify-between rounded-xl border border-line px-3 py-2.5 text-left"
      >
        <span className="text-sm">Paid automatically (autopay)</span>
        <Toggle on={autopay} />
      </button>
      <div className="flex justify-end gap-2 pt-1">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" icon={Plus}>
          Add bill
        </Button>
      </div>
    </form>
  );
}
