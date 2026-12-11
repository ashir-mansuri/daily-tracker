import { CURRENCIES, CURRENCY_CODES } from '../../lib/currency';
import { cx } from '../../lib/format';
import type { CurrencyCode } from '../../types';

/** Marks a row stored in a currency other than the display currency. */
export function CurrencyBadge({ code, className }: { code: CurrencyCode; className?: string }) {
  return (
    <span
      title={CURRENCIES[code].name}
      className={cx(
        'inline-flex h-[18px] items-center rounded-md border border-line-strong/70 bg-white px-1 text-[10px] font-semibold tracking-wide text-ink-soft',
        className,
      )}
    >
      {code}
    </span>
  );
}

/** One field: currency picker + amount, styled like the other inputs. */
export function MoneyInput({
  amount,
  onAmount,
  currency,
  onCurrency,
  label = 'Amount',
  autoFocus,
  className,
}: {
  amount: string;
  onAmount: (v: string) => void;
  currency: CurrencyCode;
  onCurrency: (c: CurrencyCode) => void;
  label?: string;
  autoFocus?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cx(
        'flex h-10 w-full items-stretch overflow-hidden rounded-xl border border-line bg-white transition-[border-color,box-shadow] duration-150 focus-within:border-ink-soft focus-within:ring-3 focus-within:ring-ink/8',
        className,
      )}
    >
      <select
        aria-label="Currency"
        value={currency}
        onChange={(e) => onCurrency(e.target.value as CurrencyCode)}
        className="w-[4.6rem] shrink-0 cursor-pointer border-r border-line bg-subtle/60 pl-2.5 text-[13px] font-semibold text-ink-soft outline-none"
      >
        {CURRENCY_CODES.map((c) => (
          <option key={c} value={c}>
            {CURRENCIES[c].symbol} {c}
          </option>
        ))}
      </select>
      <input
        aria-label={label}
        inputMode="decimal"
        autoFocus={autoFocus}
        data-autofocus={autoFocus ? true : undefined}
        value={amount}
        onChange={(e) => onAmount(e.target.value)}
        placeholder="0"
        className="tnum min-w-0 flex-1 bg-transparent px-3 text-ink outline-none placeholder:text-muted/80"
      />
    </div>
  );
}
