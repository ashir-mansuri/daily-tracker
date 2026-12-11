import type { CurrencyCode } from '../types';

export const CURRENCY_CODES: CurrencyCode[] = ['INR', 'USD', 'EUR', 'GBP', 'CAD'];

/** Each currency formats in its home locale (₹1,24,900 · $1,249.00 · €1,249). */
export const CURRENCIES: Record<CurrencyCode, { symbol: string; name: string; locale: string }> = {
  INR: { symbol: '₹', name: 'Indian rupee', locale: 'en-IN' },
  USD: { symbol: '$', name: 'US dollar', locale: 'en-US' },
  EUR: { symbol: '€', name: 'Euro', locale: 'en-IE' },
  GBP: { symbol: '£', name: 'British pound', locale: 'en-GB' },
  CAD: { symbol: '$', name: 'Canadian dollar', locale: 'en-CA' },
};

/**
 * Default rates: units of each currency per 1 US dollar, mid-market levels from
 * early December 2026. They are editable in Settings; nothing is fetched live.
 */
export const DEFAULT_RATES_PER_USD: Record<CurrencyCode, number> = {
  USD: 1,
  INR: 92.9,
  EUR: 0.92,
  GBP: 0.77,
  CAD: 1.43,
};
export const DEFAULT_RATES_DATE = '2026-12-08';

export function convert(amount: number, from: CurrencyCode, to: CurrencyCode, ratesPerUSD: Record<CurrencyCode, number>): number {
  if (from === to) return amount;
  const a = ratesPerUSD[from];
  const b = ratesPerUSD[to];
  if (!a || !b) return amount;
  return (amount / a) * b;
}

/** "1 {code} = x {display}", the way people read a rate. */
export function rateIn(code: CurrencyCode, display: CurrencyCode, ratesPerUSD: Record<CurrencyCode, number>): number {
  return convert(1, code, display, ratesPerUSD);
}

/* Stable option objects (RollingNumber needs referentially stable formats). */
const wholeFormats = new Map<CurrencyCode, Intl.NumberFormatOptions>();
const formatters = new Map<string, Intl.NumberFormat>();

export function wholeMoneyFormat(code: CurrencyCode): Intl.NumberFormatOptions {
  let f = wholeFormats.get(code);
  if (!f) {
    f = { style: 'currency', currency: code, maximumFractionDigits: 0 };
    wholeFormats.set(code, f);
  }
  return f;
}

function formatter(code: CurrencyCode, kind: 'whole' | 'precise' | 'compact'): Intl.NumberFormat {
  const key = `${code}:${kind}`;
  let f = formatters.get(key);
  if (!f) {
    const base = { style: 'currency', currency: code } as const;
    f = new Intl.NumberFormat(
      CURRENCIES[code].locale,
      kind === 'whole'
        ? { ...base, maximumFractionDigits: 0 }
        : kind === 'precise'
          ? { ...base, minimumFractionDigits: 2, maximumFractionDigits: 2 }
          : { ...base, notation: 'compact', maximumFractionDigits: 1 },
    );
    formatters.set(key, f);
  }
  return f;
}

/** Whole units unless the amount has cents (₹2,150 · $12.99). */
export function formatAmount(amount: number, code: CurrencyCode): string {
  const hasCents = Math.abs(amount % 1) > 0.004;
  return formatter(code, hasCents ? 'precise' : 'whole').format(amount);
}

export const formatWhole = (amount: number, code: CurrencyCode) => formatter(code, 'whole').format(Math.round(amount));
export const formatCompact = (amount: number, code: CurrencyCode) => formatter(code, 'compact').format(amount);

/** Round a typed amount to cents. */
export const toCents = (n: number) => Math.round(n * 100) / 100;

export function parseAmount(raw: string): number {
  const n = Number(raw.replace(/[^\d.]/g, ''));
  return Number.isFinite(n) ? toCents(n) : 0;
}
