import { useState, type FormEvent, type Ref } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Package, Plus, Search, ShoppingBag, X } from 'lucide-react';
import { PRODUCT_CATEGORIES } from '../config';
import { cx } from '../lib/format';
import { spring, staggerDelay } from '../motion/tokens';
import { useStore } from '../state/store';
import { useMoney } from '../state/useMoney';
import { parseAmount } from '../lib/currency';
import { formatMedium } from '../lib/date';
import { useToast } from '../components/motion/Toast';
import { MoneyInput } from '../components/ui/money';
import type { CurrencyCode, SpendCategory } from '../types';
import type { Product, ProductCategory, ProductStatus } from '../types';
import { Dialog, useDialog } from '../components/motion/Dialog';
import { RollingNumber } from '../components/motion/RollingNumber';
import { Segmented } from '../components/motion/Segmented';
import { Button, EmptyState, Field, IconButton, inputClass, selectClass, selectStyle } from '../components/ui/primitives';

type Filter = 'all' | ProductStatus;

const statusOptions = [
  { value: 'have' as const, label: 'Got it', icon: Check, indicatorClassName: 'bg-sage-50 ring-1 ring-sage-500/25 shadow-none', activeTextClassName: 'text-sage-700' },
  { value: 'buy' as const, label: 'To buy', icon: ShoppingBag, indicatorClassName: 'bg-sand-50 ring-1 ring-sand-500/30 shadow-none', activeTextClassName: 'text-sand-700' },
];

export function ProductsView({ today }: { today: string }) {
  const { data, actions } = useStore();
  const toast = useToast();
  const expenseDialog = useDialog();
  const [purchase, setPurchase] = useState<Product | null>(null);

  /** Flipping To buy → Got it offers (never forces) logging the purchase in Money. */
  const setStatus = (p: Product, status: ProductStatus) => {
    actions.setProductStatus(p.id, status);
    if (p.status === 'buy' && status === 'have') {
      toast({
        message: `${p.name} is back on the shelf`,
        detail: 'Log what you paid in Money?',
        action: {
          label: 'Log expense',
          onClick: (e) => {
            setPurchase(p);
            expenseDialog.open(e);
          },
        },
      });
    }
  };
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const addDialog = useDialog();

  const have = data.products.filter((p) => p.status === 'have').length;
  const buy = data.products.length - have;
  const q = query.trim().toLowerCase();
  const visible = data.products.filter(
    (p) => (filter === 'all' || p.status === filter) && (!q || `${p.name} ${p.brand}`.toLowerCase().includes(q)),
  );
  const groups = PRODUCT_CATEGORIES.map((c) => ({ ...c, items: visible.filter((p) => p.category === c.id) })).filter(
    (g) => g.items.length > 0,
  );

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-line bg-card p-5 shadow-card sm:p-6" aria-label="Inventory summary">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">Products</h1>
            <p className="mt-1 text-sm text-muted">Your shelf, by category. Flip anything you've run out of to “To buy”.</p>
          </div>
          <Button variant="primary" icon={Plus} onClick={(e) => addDialog.open(e)}>
            Add item
          </Button>
        </div>
        <dl className="mt-5 grid grid-cols-3 gap-2 sm:max-w-md">
          {[
            { label: 'Products', value: data.products.length, cls: 'bg-subtle/70' },
            { label: 'Got it', value: have, cls: 'bg-sage-50 text-sage-700' },
            { label: 'To buy', value: buy, cls: 'bg-sand-50 text-sand-700' },
          ].map((s) => (
            <div key={s.label} className={cx('rounded-2xl px-4 py-3', s.cls)}>
              <dt className="text-xs opacity-80">{s.label}</dt>
              <dd className="stat-num text-2xl font-semibold">
                <RollingNumber value={s.value} />
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Segmented<Filter>
            ariaLabel="Filter by status"
            size="sm"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'have', label: 'Got it' },
              { value: 'buy', label: 'To buy' },
            ]}
          />
          <label className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              className={cx(inputClass, 'pl-9')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products or brands"
              aria-label="Search products"
            />
          </label>
        </div>
      </section>

      {groups.length === 0 ? (
        <EmptyState icon={Package} title={data.products.length ? 'Nothing matches' : 'No products yet'}>
          {data.products.length ? 'Try another filter or search.' : 'Add what is on your shelf to track refills.'}
        </EmptyState>
      ) : (
        <div className="relative grid items-start gap-5 lg:grid-cols-2">
          <AnimatePresence mode="popLayout" initial={false}>
            {groups.map((g, gi) => {
              const Icon = g.icon;
              const toBuy = g.items.filter((p) => p.status === 'buy').length;
              return (
                <motion.section
                  key={g.id}
                  layout="position"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0, transition: { ...spring.standard, delay: staggerDelay(gi, 0.03) } }}
                  exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.12 } }}
                  transition={spring.standard}
                  className="rounded-2xl border border-line bg-card shadow-card"
                  aria-label={g.id}
                >
                  <header className="flex items-center justify-between gap-2 px-5 pt-4 pb-2">
                    <h2 className="flex items-center gap-2 text-[15px] font-semibold">
                      <Icon className="size-4 text-muted" strokeWidth={1.75} aria-hidden />
                      {g.id}
                    </h2>
                    <span className="text-xs text-muted">
                      {g.items.length}
                      {toBuy > 0 && <span className="text-sand-700"> · {toBuy} to buy</span>}
                    </span>
                  </header>
                  <ul className="relative px-3 pb-3">
                    <AnimatePresence mode="popLayout" initial={false}>
                      {g.items.map((p) => (
                        <ProductRow
                          key={p.id}
                          product={p}
                          onStatus={(s) => setStatus(p, s)}
                          onRemove={() => actions.removeProduct(p.id)}
                        />
                      ))}
                    </AnimatePresence>
                  </ul>
                </motion.section>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      <Dialog dialog={expenseDialog} title="Log expense in Money" description={purchase ? `${purchase.brand} ${purchase.name}`.trim() : undefined}>
        {purchase && (
          <LogExpenseForm
            key={purchase.id}
            product={purchase}
            date={today}
            onCancel={expenseDialog.close}
            onSave={(entry) => {
              actions.addSpend(entry);
              expenseDialog.close();
              toast({ message: 'Expense logged in Money', detail: formatMedium(entry.date), tone: 'success' });
            }}
          />
        )}
      </Dialog>

      <Dialog dialog={addDialog} title="Add item" description="It will appear under its category.">
        <AddProductForm
          onCancel={addDialog.close}
          onSubmit={(p) => {
            actions.addProduct(p);
            if (filter !== 'all' && filter !== p.status) setFilter('all');
            addDialog.close();
          }}
        />
      </Dialog>
    </div>
  );
}

function ProductRow({
  product,
  onStatus,
  onRemove,
  ref,
}: {
  product: Product;
  onStatus: (s: ProductStatus) => void;
  onRemove: () => void;
  /** AnimatePresence popLayout measures the row through this ref (React 19 ref-as-prop). */
  ref?: Ref<HTMLLIElement>;
}) {
  return (
    <motion.li
      ref={ref}
      layout="position"
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      transition={spring.standard}
      className="group flex items-center gap-2 rounded-xl px-2 py-2 hover:bg-subtle/60"
    >
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-[14px] leading-snug font-medium">{product.name}</p>
        <p className="truncate text-xs text-muted">{product.brand || '—'}</p>
      </div>
      <Segmented<ProductStatus>
        ariaLabel={`Status of ${product.name}`}
        size="xs"
        value={product.status}
        onChange={onStatus}
        options={statusOptions.map((o) => ({ ...o, label: <span className="max-[380px]:sr-only">{o.label}</span>, ariaLabel: o.label }))}
      />
      <IconButton
        icon={X}
        label={`Delete ${product.name}`}
        size="sm"
        subtle
        onClick={onRemove}
        className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
      />
    </motion.li>
  );
}

function AddProductForm({ onSubmit, onCancel }: { onSubmit: (p: Omit<Product, 'id'>) => void; onCancel: () => void }) {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Serums');
  const [status, setStatus] = useState<ProductStatus>('have');
  const [error, setError] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Name the product.');
    onSubmit({ name: name.trim(), brand: brand.trim(), category, status });
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Product name" error={error}>
        <input data-autofocus className={inputClass} value={name} onChange={(e) => (setName(e.target.value), setError(''))} placeholder="e.g. Ceramide Moisturiser" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Brand">
          <input className={inputClass} value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Optional" />
        </Field>
        <Field label="Category">
          <select className={selectClass} style={selectStyle} value={category} onChange={(e) => setCategory(e.target.value as ProductCategory)}>
            {PRODUCT_CATEGORIES.map((c) => (
              <option key={c.id}>{c.id}</option>
            ))}
          </select>
        </Field>
      </div>
      <div>
        <span className="mb-1.5 block text-[13px] font-medium text-ink-soft">Status</span>
        <Segmented<ProductStatus> ariaLabel="Status" value={status} onChange={setStatus} options={statusOptions} />
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" icon={Plus}>
          Add item
        </Button>
      </div>
    </form>
  );
}

function LogExpenseForm({
  product,
  date,
  onSave,
  onCancel,
}: {
  product: Product;
  date: string;
  onSave: (e: { date: string; amount: number; currency: CurrencyCode; label: string; category: SpendCategory }) => void;
  onCancel: () => void;
}) {
  const money = useMoney();
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(money.display);
  const value = parseAmount(amount);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (value > 0) onSave({ date, amount: value, currency, label: `${product.brand} ${product.name}`.trim(), category: 'Wellness' });
      }}
      className="space-y-4"
    >
      <div>
        <span className="mb-1.5 block text-[13px] font-medium text-ink-soft">What you paid</span>
        <MoneyInput amount={amount} onAmount={setAmount} currency={currency} onCurrency={setCurrency} autoFocus />
      </div>
      <p className="text-xs text-muted">Logged for {formatMedium(date)} under Wellness.</p>
      <div className="flex justify-end gap-2">
        <Button onClick={onCancel}>Skip</Button>
        <Button type="submit" variant="primary" disabled={!value}>
          Log expense
        </Button>
      </div>
    </form>
  );
}
