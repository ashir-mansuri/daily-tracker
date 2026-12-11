import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FileUp } from 'lucide-react';
import { daysBetween, formatMedium } from '../../lib/date';
import { cx } from '../../lib/format';
import { historyAverages, MAX_IMPORT_CHARS, parsePeriodHistory } from '../../lib/periodImport';
import { spring } from '../../motion/tokens';
import { useStore } from '../../state/store';
import type { ISODate } from '../../types';
import { Dialog, type DialogController } from '../../components/motion/Dialog';
import { useToast } from '../../components/motion/Toast';
import { Button, inputClass } from '../../components/ui/primitives';

const MAX_FILE_BYTES = 1_000_000;

/**
 * Import past periods in one go. Adds to the existing history (never replaces
 * other data), previews exactly what was understood before anything is saved,
 * and offers the averages from the imported cycles.
 */
export function ImportHistoryDialog({ dialog, today }: { dialog: DialogController; today: ISODate }) {
  const { data, actions } = useStore();
  const toast = useToast();
  const [text, setText] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);
  const [useAverages, setUseAverages] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  const result = useMemo(() => (text.trim() ? parsePeriodHistory(text, today) : null), [text, today]);
  const periods = result?.periods ?? [];
  const averages = historyAverages(periods);
  const known = new Set([...(data.cycleData.lastPeriodStart ? [data.cycleData.lastPeriodStart] : []), ...data.cycleData.pastStarts]);
  const fresh = periods.filter((p) => !known.has(p.start)).length;

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileError(null);
    if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
      setFileError('PDFs can’t be read here. Open the PDF, copy its Cycle History list and paste it below, or use a CSV file.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFileError('That file is too large for a period history (1 MB max).');
      return;
    }
    setText((await file.text()).slice(0, MAX_IMPORT_CHARS));
  };

  const reset = () => {
    setText('');
    setFileError(null);
    setUseAverages(true);
  };

  const save = () => {
    const added = actions.importPeriods(
      periods.map((p) => p.start),
      data.cycleData,
      useAverages ? { cycleLength: averages.cycleLength ?? undefined, periodLength: averages.periodLength ?? undefined } : {},
    );
    toast({
      message: added ? `Added ${added} period${added === 1 ? '' : 's'}` : 'Nothing new to add',
      detail: added ? 'Your cycle predictions now use this history.' : 'Those periods were already in your history.',
      tone: added ? 'success' : 'default',
    });
    reset();
    dialog.close();
  };

  return (
    <Dialog
      dialog={dialog}
      title="Import period history"
      description="Adds past periods to your cycle history. Nothing else in the app changes."
      width={540}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button icon={FileUp} onClick={() => fileRef.current?.click()}>
            Choose a CSV or text file
          </Button>
          <input ref={fileRef} type="file" accept=".csv,.txt,text/csv,text/plain" className="hidden" onChange={onFile} />
          <span className="text-xs text-muted">or paste below</span>
        </div>
        {fileError && (
          <p role="alert" className="text-xs text-rose-700">
            {fileError}
          </p>
        )}
        <label className="block">
          <span className="sr-only-text">Period history text</span>
          <textarea
            className={cx(inputClass, 'h-32 resize-y py-2 font-mono text-[13px] leading-relaxed')}
            placeholder={'period_start,period_days\n2026-11-13,6\n2026-12-10,6\n\nor a report’s history list:\nNov 13 - Dec 9  6 Days  27 Days'}
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, MAX_IMPORT_CHARS))}
          />
        </label>

        <AnimatePresence initial={false} mode="popLayout">
          {result && (
            <motion.div key={periods.length ? 'ok' : 'none'} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring.snappy}>
              {periods.length ? (
                <div className="rounded-xl border border-line">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-3 py-2.5">
                    <p className="text-[14px] font-semibold">
                      {periods.length} period{periods.length === 1 ? '' : 's'} found
                      <span className="font-normal text-muted">
                        {' '}
                        · {formatMedium(periods[0].start)} – {formatMedium(periods[periods.length - 1].start)}
                      </span>
                    </p>
                    <p className="text-xs text-muted">
                      {fresh} new{periods.length - fresh ? `, ${periods.length - fresh} already saved` : ''}
                      {result.skipped ? `, ${result.skipped} line${result.skipped === 1 ? '' : 's'} skipped` : ''}
                    </p>
                  </div>
                  <ol className="max-h-44 divide-y divide-line overflow-y-auto text-[13px]" aria-label="Periods to import">
                    {[...periods].reverse().map((p, i, arr) => {
                      // A cycle runs from this start to the next (newer) one, as in the report.
                      const newer = arr[i - 1];
                      return (
                        <li key={p.start} className="flex items-center justify-between gap-3 px-3 py-1.5">
                          <span>
                            {formatMedium(p.start)}
                            {known.has(p.start) && <span className="ml-1.5 text-xs text-muted">already saved</span>}
                          </span>
                          <span className="tnum text-xs text-muted">
                            {p.days ? `${p.days}-day period` : ''}
                            {newer ? `${p.days ? ' · ' : ''}${daysBetween(p.start, newer.start)}-day cycle` : `${p.days ? ' · ' : ''}current`}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                  {(averages.cycleLength || averages.periodLength) && (
                    <label className="flex cursor-pointer items-start gap-2.5 border-t border-line px-3 py-2.5">
                      <input type="checkbox" className="mt-0.5 size-4 accent-[#2b2723]" checked={useAverages} onChange={(e) => setUseAverages(e.target.checked)} />
                      <span className="text-[13px]">
                        Use these averages:{' '}
                        <strong>
                          {[averages.cycleLength && `${averages.cycleLength}-day cycle`, averages.periodLength && `${averages.periodLength}-day period`]
                            .filter(Boolean)
                            .join(', ')}
                        </strong>
                        <span className="block text-xs text-muted">
                          Now {data.cycleData.cycleLength}-day cycle, {data.cycleData.periodLength}-day period.
                        </span>
                      </span>
                    </label>
                  )}
                </div>
              ) : (
                <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-[13px] text-rose-700">
                  No period dates found. Use one start date per line (2026-12-10, 10 Dec 2026 or Dec 10, 2026), or paste a report’s history
                  list.
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex justify-end gap-2">
          <Button
            onClick={() => {
              reset();
              dialog.close();
            }}
          >
            Cancel
          </Button>
          <Button variant="primary" disabled={!periods.length} onClick={save}>
            {fresh ? `Add ${fresh} period${fresh === 1 ? '' : 's'}` : periods.length ? 'Update averages' : 'Add periods'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
