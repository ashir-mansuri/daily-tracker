import { useRef, useState, type ChangeEvent, type MouseEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ClipboardCopy,
  CloudDownload,
  CloudUpload,
  Database,
  Download,
  FileUp,
  HardDrive,
  Link2Off,
  LoaderCircle,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { BACKUP_FILENAME, parseBackup, serializeSnapshot } from '../../lib/backup';
import { MAX_BACKUP_CHARS } from '../../lib/validate';
import { CURRENCIES, CURRENCY_CODES, DEFAULT_RATES_DATE, DEFAULT_RATES_PER_USD, convert, parseAmount, rateIn } from '../../lib/currency';
import { formatShort, formatTimestamp, toISO } from '../../lib/date';
import { cx } from '../../lib/format';
import { copyText, saveTextFile } from '../../lib/platform';
import { ease, spring } from '../../motion/tokens';
import { useReduceMotion, useSystemReducedMotion } from '../../motion/reduced-motion';
import { useSlideDirection } from '../WeekStrip';
import { useStore } from '../../state/store';
import { useSync } from '../../state/sync';
import type { AppData, CurrencyCode, HeightUnit, ThemeMode } from '../../types';
import { Dialog, useDialog, type DialogController } from '../motion/Dialog';
import { Segmented } from '../motion/Segmented';
import { Toggle } from '../motion/Toggle';
import { useToast } from '../motion/Toast';
import { MoneyInput } from '../ui/money';
import { Button, inputClass } from '../ui/primitives';

type Section = 'general' | 'currency' | 'backup';

/**
 * Settings as one origin-aware sheet with three sections. Switching section
 * slides the content in the direction of travel, like the main tabs.
 */
export function SettingsDialog({
  dialog,
  onLoadSample,
  onClear,
}: {
  dialog: DialogController;
  onLoadSample: (e: MouseEvent<HTMLElement>) => void;
  onClear: (e: MouseEvent<HTMLElement>) => void;
}) {
  const [section, setSection] = useState<Section>('general');
  const order: Section[] = ['general', 'currency', 'backup'];
  const dir = useSlideDirection(order.indexOf(section));
  const reduce = useReduceMotion();

  return (
    <Dialog dialog={dialog} title="Settings" width={560}>
      <Segmented<Section>
        ariaLabel="Settings section"
        fill
        size="sm"
        value={section}
        onChange={setSection}
        options={[
          { value: 'general', label: 'General' },
          { value: 'currency', label: 'Currency' },
          {
            value: 'backup',
            label: (
              <>
                <span className="max-sm:hidden">Backup & sync</span>
                <span className="sm:hidden">Backup</span>
              </>
            ),
            ariaLabel: 'Backup & sync',
          },
        ]}
      />
      <div className="relative mt-5 overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={section}
            custom={dir}
            initial={{ opacity: 0, x: reduce ? 0 : dir * 20 }}
            animate={{ opacity: 1, x: 0, transition: { x: spring.standard, opacity: { duration: 0.16 } } }}
            exit={{ opacity: 0, x: reduce ? 0 : dir * -20, transition: { duration: 0.12, ease: ease.accelerate } }}
          >
            {section === 'general' && <GeneralSection onLoadSample={onLoadSample} onClear={onClear} />}
            {section === 'currency' && <CurrencySection />}
            {section === 'backup' && <BackupSection />}
          </motion.div>
        </AnimatePresence>
      </div>
    </Dialog>
  );
}

function Row({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

/* ---------- General ---------- */

function GeneralSection({
  onLoadSample,
  onClear,
}: {
  onLoadSample: (e: MouseEvent<HTMLElement>) => void;
  onClear: (e: MouseEvent<HTMLElement>) => void;
}) {
  const { data, actions } = useStore();
  const system = useSystemReducedMotion();
  const reduce = data.prefs.reduceMotion || system;
  return (
    <div className="divide-y divide-line">
      <button
        type="button"
        role="switch"
        aria-checked={reduce}
        disabled={system}
        onClick={() => actions.setReduceMotion(!data.prefs.reduceMotion)}
        className="flex w-full items-center justify-between gap-4 py-3 text-left"
      >
        <span>
          <span className="block text-sm font-medium">Reduce motion</span>
          <span className="block text-xs text-muted">
            {system ? 'On: your device asks for reduced motion' : 'Swap slides and springs for quick fades'}
          </span>
        </span>
        <Toggle on={reduce} />
      </button>
      <Row title="Weight unit" hint="Gym loads are stored in kg and shown in your unit.">
        <Segmented
          ariaLabel="Weight unit"
          size="xs"
          value={data.prefs.weightUnit}
          onChange={actions.setWeightUnit}
          options={[
            { value: 'kg', label: 'kg' },
            { value: 'lbs', label: 'lbs' },
          ]}
        />
      </Row>
      <Row title="Height unit" hint="Body profile height and measurements.">
        <Segmented<HeightUnit>
          ariaLabel="Height unit"
          size="xs"
          value={data.prefs.heightUnit}
          onChange={actions.setHeightUnit}
          options={[
            { value: 'cm', label: 'cm' },
            { value: 'ftin', label: 'ft·in', ariaLabel: 'Feet and inches' },
          ]}
        />
      </Row>
      <Row title="Theme" hint="Auto switches to the floral theme when your body profile is Female.">
        <Segmented<ThemeMode>
          ariaLabel="Theme"
          size="xs"
          value={data.prefs.theme}
          onChange={actions.setTheme}
          options={[
            { value: 'auto', label: 'Auto' },
            { value: 'floral', label: 'Floral', indicatorClassName: 'bg-[#fcb0ac]', activeTextClassName: 'text-[#5c3a37]' },
            { value: 'classic', label: 'Classic' },
          ]}
        />
      </Row>
      <div className="flex flex-wrap gap-2 pt-4">
        <Button size="sm" icon={Database} onClick={onLoadSample}>
          Load sample data
        </Button>
        <Button size="sm" icon={RotateCcw} onClick={onClear} className="text-rose-700">
          Reset: clear all data
        </Button>
      </div>
    </div>
  );
}

/* ---------- Currency ---------- */

function CurrencySection() {
  const { data, actions } = useStore();
  const { displayCurrency: display, ratesPerUSD: rates } = data.prefs;
  const budgetInDisplay = convert(data.prefs.dailySpendBudget, data.prefs.budgetCurrency, display, rates);
  const [budget, setBudget] = useState(String(Math.round(budgetInDisplay)));
  const isDefault = CURRENCY_CODES.every((c) => Math.abs(rates[c] - DEFAULT_RATES_PER_USD[c]) < 1e-9);

  const commitRate = (code: CurrencyCode, raw: string) => {
    const r = parseFloat(raw.replace(/[^\d.]/g, ''));
    if (!Number.isFinite(r) || r <= 0) return;
    // "1 code = r display" → units of code per USD, then re-anchor so USD stays 1.
    const next = { ...rates, [code]: rates[display] / r };
    const k = next.USD;
    const normalized = Object.fromEntries(CURRENCY_CODES.map((c) => [c, Number((next[c] / k).toPrecision(8))])) as Record<CurrencyCode, number>;
    actions.setRates(normalized, toISO(new Date()));
  };

  return (
    <div>
      <p className="mb-2 text-sm font-medium">Display currency</p>
      <p className="mb-3 text-xs text-muted">Totals, charts and KPI cards convert every bill and expense into this currency.</p>
      <Segmented<CurrencyCode>
        ariaLabel="Display currency"
        fill
        size="sm"
        value={display}
        onChange={(c) => {
          actions.setDisplayCurrency(c);
          setBudget(String(Math.round(convert(data.prefs.dailySpendBudget, data.prefs.budgetCurrency, c, rates))));
        }}
        options={CURRENCY_CODES.map((c) => ({
          value: c,
          label: (
            <span className="flex items-baseline gap-1">
              <span>{CURRENCIES[c].symbol}</span>
              <span className="max-[380px]:hidden">{c}</span>
            </span>
          ),
          ariaLabel: `${CURRENCIES[c].name} (${c})`,
        }))}
      />

      <div className="mt-6 flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium">Exchange rates</p>
        <p className="text-xs text-muted">
          {isDefault ? `Mid-market, ${formatShort(DEFAULT_RATES_DATE)}` : `Edited ${formatShort(data.prefs.ratesUpdatedAt)}`}
        </p>
      </div>
      <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
        {CURRENCY_CODES.filter((c) => c !== display).map((c) => (
          <RateRow key={`${c}-${display}-${rates[c]}-${rates[display]}`} code={c} display={display} value={rateIn(c, display, rates)} onCommit={(v) => commitRate(c, v)} />
        ))}
      </ul>
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-xs text-muted">Rates aren’t fetched live. Edit them to match your bank or card.</p>
        <Button size="sm" variant="ghost" icon={RotateCcw} disabled={isDefault} onClick={() => actions.setRates({ ...DEFAULT_RATES_PER_USD }, DEFAULT_RATES_DATE)}>
          Defaults
        </Button>
      </div>

      <div className="mt-6">
        <p className="mb-2 text-sm font-medium">Daily spending budget</p>
        <MoneyInput
          amount={budget}
          onAmount={setBudget}
          currency={display}
          onCurrency={(c) => {
            actions.setDisplayCurrency(c);
            setBudget(String(Math.round(convert(data.prefs.dailySpendBudget, data.prefs.budgetCurrency, c, rates))));
          }}
          label="Daily budget"
          className="max-w-[16rem]"
        />
        <div className="mt-2 flex items-center gap-2">
          <Button size="sm" variant="primary" disabled={parseAmount(budget) === Math.round(budgetInDisplay)} onClick={() => actions.setBudget(parseAmount(budget), display)}>
            Save budget
          </Button>
          <span className="text-xs text-muted">Drawn as the dashed line on the weekly chart.</span>
        </div>
      </div>
    </div>
  );
}

function RateRow({ code, display, value, onCommit }: { code: CurrencyCode; display: CurrencyCode; value: number; onCommit: (v: string) => void }) {
  const digits = value >= 100 ? 2 : value >= 1 ? 3 : 4;
  const [draft, setDraft] = useState(value.toFixed(digits));
  return (
    <li className="flex items-center justify-between gap-3 px-3 py-2">
      <span className="text-sm">
        1 {code} <span className="text-muted">({CURRENCIES[code].symbol})</span> =
      </span>
      <span className="flex items-center gap-2">
        <input
          inputMode="decimal"
          aria-label={`${display} per 1 ${code}`}
          className={cx(inputClass, 'tnum h-9 w-28 text-right')}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => onCommit(draft)}
          onKeyDown={(e) => e.key === 'Enter' && onCommit(draft)}
        />
        <span className="w-10 text-sm text-muted">{display}</span>
      </span>
    </li>
  );
}

/* ---------- Backup & sync ---------- */

function summarize(d: AppData): string {
  const days = Object.keys(d.byDate).length;
  const workouts = Object.keys(d.workouts).length;
  return `${days} logged days · ${d.products.length} products · ${d.bills.length} bills · ${workouts} workouts`;
}

function BackupSection() {
  const { data, actions } = useStore();
  const sync = useSync();
  const toast = useToast();
  const restoreDialog = useDialog();
  const [pending, setPending] = useState<{
    source: 'drive' | 'file';
    data: AppData;
    exportedAt?: string;
    dropped: number;
    modifiedTime?: string;
  } | null>(null);
  const [paste, setPaste] = useState('');
  const [showPaste, setShowPaste] = useState(false);
  const [importError, setImportError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  // Inside a Claude artifact preview the sandbox blocks Google's sign-in script,
  // so Drive is switched off there (JSON export/import still work).
  const sandboxed = 'claude' in window;
  const busy = sync.status !== 'idle';
  const clientId = sandboxed ? '' : sync.envClientId || sync.meta.clientId;

  const restoreFromDrive = async (e: MouseEvent<HTMLElement>) => {
    setPending(null);
    restoreDialog.open(e);
    const result = await sync.fetchRemote();
    if (result) setPending({ source: 'drive', ...result });
    else restoreDialog.close();
  };

  const backup = async () => {
    const ok = await sync.backupNow();
    if (ok) toast({ message: 'Backed up to Google Drive', detail: BACKUP_FILENAME, tone: 'success' });
  };

  const stageImport = (text: string, e?: MouseEvent<HTMLElement>) => {
    try {
      const parsed = parseBackup(text);
      setImportError('');
      setPending({ source: 'file', ...parsed });
      restoreDialog.open(e);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Couldn’t read that backup.');
    }
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    // Check size before reading: file.text() of a huge file can freeze or crash the tab.
    if (file.size > MAX_BACKUP_CHARS) {
      setImportError(`That file is too large to be a tracker backup (limit ${Math.round(MAX_BACKUP_CHARS / 1e6)} MB).`);
      return;
    }
    stageImport(await file.text());
  };

  const confirmRestore = () => {
    if (!pending) return;
    if (pending.source === 'drive' && pending.modifiedTime) sync.applyRestore(pending.data, pending.modifiedTime);
    else actions.replaceAll(pending.data);
    restoreDialog.close();
    toast({ message: pending.source === 'drive' ? 'Restored from Google Drive' : 'Backup imported', tone: 'success' });
    setPending(null);
  };

  return (
    <div className="space-y-6">
      {/* Google Drive */}
      <section aria-label="Google Drive">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-subtle text-ink-soft">
            <HardDrive className="size-5" strokeWidth={1.75} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">Google Drive</p>
            <p className="text-xs text-muted">
              {sync.connected ? 'Connected' : 'Not connected'}
              {sync.meta.lastSyncedAt &&
                ` · Last ${sync.meta.lastAction === 'restore' ? 'restore' : 'backup'} ${formatTimestamp(sync.meta.lastSyncedAt).toLowerCase()}`}
            </p>
          </div>
          {sync.connected && (
            <Button size="sm" variant="ghost" icon={Link2Off} onClick={() => void sync.disconnect()}>
              Disconnect
            </Button>
          )}
        </div>

        {sandboxed && (
          <p className="mt-3 rounded-xl bg-sand-50 px-3 py-2 text-[13px] text-sand-700">
            Google sign-in can’t run inside this preview. Drive sync works once you host the app yourself (see the README). Export and
            Copy JSON work here.
          </p>
        )}

        {!sync.envClientId && !sandboxed && (
          <label className="mt-3 block">
            <span className="mb-1.5 block text-xs font-medium text-ink-soft">OAuth client ID</span>
            <input
              className={cx(inputClass, 'font-mono text-[13px]')}
              placeholder="1234-abc.apps.googleusercontent.com"
              defaultValue={sync.meta.clientId}
              onBlur={(e) => sync.setClientId(e.target.value)}
              spellCheck={false}
              autoComplete="off"
            />
            <span className="mt-1 block text-xs text-muted">
              Create a Web client in Google Cloud and add this site to its authorized JavaScript origins. See the README.
            </span>
          </label>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {!sync.connected && (
            <Button size="sm" variant="primary" disabled={!clientId || busy} onClick={() => void sync.connect()}>
              {sync.status === 'connecting' && <LoaderCircle className="size-3.5 animate-spin" aria-hidden />}
              Connect Google Drive
            </Button>
          )}
          <Button size="sm" icon={sync.status === 'backing-up' ? undefined : CloudUpload} disabled={!clientId || busy} onClick={() => void backup()}>
            {sync.status === 'backing-up' && <LoaderCircle className="size-3.5 animate-spin" aria-hidden />}
            Sync / Back up now
          </Button>
          <Button size="sm" icon={CloudDownload} disabled={!clientId || busy} onClick={(e) => void restoreFromDrive(e)}>
            Restore from Drive
          </Button>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={sync.meta.autoBackup}
          onClick={() => sync.setAutoBackup(!sync.meta.autoBackup)}
          className="mt-3 flex w-full items-center justify-between gap-4 rounded-xl border border-line px-3 py-2.5 text-left"
        >
          <span>
            <span className="block text-sm">Back up automatically</span>
            <span className="block text-xs text-muted">20 s after a change, once this device has backed up or restored</span>
          </span>
          <Toggle on={sync.meta.autoBackup} />
        </button>

        <AnimatePresence initial={false}>
          {sync.error && (
            <motion.p
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-[13px] text-rose-700"
            >
              {sync.error}
              {sync.conflict && (
                <button type="button" onClick={() => void sync.backupNow(true)} className="press ml-2 font-semibold underline underline-offset-2">
                  Overwrite Drive backup
                </button>
              )}
            </motion.p>
          )}
        </AnimatePresence>
      </section>

      {/* Local file fallback */}
      <section aria-label="Local backup" className="border-t border-line pt-5">
        <p className="text-sm font-medium">Local backup file</p>
        <p className="mb-3 text-xs text-muted">Works offline and anywhere. Your data is also cached in this browser as you go.</p>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            icon={Download}
            onClick={async () => {
              const outcome = await saveTextFile(`daily-tracker-${toISO(new Date())}.json`, serializeSnapshot(data));
              if (outcome === 'saved') toast({ message: 'Backup file saved', tone: 'success' });
              else if (outcome === 'failed') toast({ message: 'Couldn’t save a file here. Use Copy JSON instead.', tone: 'error' });
            }}
          >
            Export JSON
          </Button>
          <Button
            size="sm"
            icon={ClipboardCopy}
            onClick={async () => {
              const ok = await copyText(serializeSnapshot(data));
              toast(ok ? { message: 'Backup JSON copied', tone: 'success' } : { message: 'Copy was blocked here.', tone: 'error' });
            }}
          >
            Copy JSON
          </Button>
          <Button size="sm" icon={FileUp} onClick={() => fileRef.current?.click()}>
            Import file
          </Button>
          <Button size="sm" variant="ghost" icon={Upload} onClick={() => setShowPaste((s) => !s)} aria-expanded={showPaste}>
            Paste JSON
          </Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onFile(e)} />
        </div>
        <AnimatePresence initial={false}>
          {showPaste && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              className="mt-3 space-y-2"
            >
              <textarea
                value={paste}
                onChange={(e) => setPaste(e.target.value)}
                rows={4}
                aria-label="Backup JSON"
                placeholder='{"app":"daily-tracker", …}'
                className={cx(inputClass, 'h-auto py-2 font-mono text-[12px]')}
              />
              <Button size="sm" variant="primary" disabled={!paste.trim()} onClick={(e) => stageImport(paste, e)}>
                Review import
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
        {importError && (
          <p role="alert" className="mt-2 text-[13px] text-rose-700">
            {importError}
          </p>
        )}
      </section>

      <Dialog dialog={restoreDialog} title={pending?.source === 'file' ? 'Import this backup?' : 'Restore from Google Drive?'} width={440}>
        {pending ? (
          <div>
            <p className="text-sm text-ink-soft">
              This replaces everything on this device with the backup
              {pending.exportedAt ? ` from ${formatTimestamp(pending.exportedAt).toLowerCase()}` : ''}. It can’t be undone.
            </p>
            <p className="mt-3 rounded-xl bg-subtle px-3 py-2 text-[13px] text-ink-soft">{summarize(pending.data)}</p>
            {pending.dropped > 0 && (
              <p className="mt-2 rounded-xl bg-sand-50 px-3 py-2 text-[13px] text-sand-700">
                {pending.dropped} invalid or unrecognised {pending.dropped === 1 ? 'entry' : 'entries'} will be skipped.
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <Button data-autofocus onClick={restoreDialog.close}>
                Cancel
              </Button>
              <Button variant="primary" onClick={confirmRestore}>
                Replace my data
              </Button>
            </div>
          </div>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted">
            <LoaderCircle className="size-4 animate-spin" aria-hidden /> Checking Google Drive for your latest backup…
          </p>
        )}
      </Dialog>
    </div>
  );
}
