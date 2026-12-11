import { useMemo } from 'react';
import { CURRENCIES, convert, formatAmount, formatCompact, formatWhole, wholeMoneyFormat } from '../lib/currency';
import type { CurrencyCode } from '../types';
import { useStore } from './store';

/**
 * Money helpers bound to the user's display currency and rates.
 * Everything that sums or charts amounts goes through toDisplay().
 */
export function useMoney() {
  const { data } = useStore();
  const { displayCurrency: display, ratesPerUSD: rates } = data.prefs;
  return useMemo(
    () => ({
      display,
      rates,
      locale: CURRENCIES[display].locale,
      /** Stable format object for <RollingNumber>. */
      rollingFormat: wholeMoneyFormat(display),
      toDisplay: (amount: number, from: CurrencyCode) => convert(amount, from, display, rates),
      /** Amount already in display currency, whole units. */
      fmt: (amountInDisplay: number) => formatWhole(amountInDisplay, display),
      fmtCompact: (amountInDisplay: number) => formatCompact(amountInDisplay, display),
      /** Amount in its own currency (row values). */
      fmtIn: (amount: number, code: CurrencyCode) => formatAmount(amount, code),
      isForeign: (code: CurrencyCode) => code !== display,
    }),
    [display, rates],
  );
}

export type Money = ReturnType<typeof useMoney>;
