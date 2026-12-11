import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Minus, Plus } from 'lucide-react';
import { cx } from '../../lib/format';
import { RollingNumber } from '../motion/RollingNumber';
import { IconButton, inputClass } from './primitives';

const format = (n: number | null) => (n === null ? '' : String(n));

/**
 * A number input that commits as you type when the value is valid, keeps your
 * draft while it isn't (so "6" on the way to "61.5" never fights you), and
 * shows the range when the draft is out of bounds. External changes (a unit
 * switch) refresh the text unless you are editing it.
 */
export function NumberField({
  label,
  value,
  onCommit,
  min,
  max,
  suffix,
  placeholder,
  integer = false,
  className,
  hideLabel = false,
  autoFocus = false,
}: {
  label: string;
  value: number | null;
  onCommit: (value: number | null) => void;
  min: number;
  max: number;
  suffix?: ReactNode;
  placeholder?: string;
  integer?: boolean;
  className?: string;
  hideLabel?: boolean;
  autoFocus?: boolean;
}) {
  const id = useId();
  const [text, setText] = useState(format(value));
  const [error, setError] = useState<string | null>(null);
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) {
      setText(format(value));
      setError(null);
    }
  }, [value]);

  const parse = (raw: string): number | null | undefined => {
    const t = raw.trim().replace(',', '.');
    if (t === '') return null;
    if (!(min < 0 ? /^-?\d+(\.\d+)?$/ : /^\d+(\.\d+)?$/).test(t)) return undefined;
    const n = Number(t);
    if (integer && !Number.isInteger(n)) return undefined;
    return n >= min && n <= max ? n : undefined;
  };

  return (
    <div className={className}>
      <label htmlFor={id} className={cx('mb-1.5 block text-[13px] font-medium text-ink-soft', hideLabel && 'sr-only-text')}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          inputMode={min < 0 ? 'text' : integer ? 'numeric' : 'decimal'}
          autoComplete="off"
          autoFocus={autoFocus}
          value={text}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          onFocus={() => (focused.current = true)}
          onBlur={() => {
            focused.current = false;
            const n = parse(text);
            if (n !== undefined) setText(format(n));
          }}
          onChange={(e) => {
            const raw = e.target.value.slice(0, 8);
            setText(raw);
            const n = parse(raw);
            if (n === undefined) {
              setError(`${min}–${max}`);
            } else {
              setError(null);
              if (n !== value) onCommit(n);
            }
          }}
          className={cx(inputClass, 'tnum', suffix ? 'pr-12' : '', error && 'border-rose-500 focus:border-rose-500')}
        />
        {suffix && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[13px] text-muted">{suffix}</span>
        )}
      </div>
      {error && (
        <span id={`${id}-err`} className="mt-1 block text-xs text-rose-700">
          Enter {integer ? 'a whole number' : 'a number'} from {error}
        </span>
      )}
    </div>
  );
}

/** − value + with a rolling number; holds its range. */
export function Stepper({
  label,
  value,
  onChange,
  min,
  max,
  unit,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
  unit: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
      <span className="text-[13px] font-medium text-ink-soft">{label}</span>
      <div className="flex items-center gap-1.5" role="group" aria-label={label}>
        <IconButton icon={Minus} label={`Shorter ${label.toLowerCase()}`} size="sm" disabled={value <= min} onClick={() => onChange(value - 1)} />
        <span className="tnum min-w-[4.5rem] text-center text-[15px] font-semibold" aria-live="polite">
          <RollingNumber value={value} /> <span className="text-xs font-normal text-muted">{unit}</span>
        </span>
        <IconButton icon={Plus} label={`Longer ${label.toLowerCase()}`} size="sm" disabled={value >= max} onClick={() => onChange(value + 1)} />
      </div>
    </div>
  );
}
