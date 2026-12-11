import { useState } from 'react';
import { LoaderCircle, LocateFixed } from 'lucide-react';
import { CALC_METHODS, CITIES, PRAYERS } from '../../data/wellness';
import { formatTime } from '../../lib/date';
import { prayerTimesFor } from '../../lib/prayer';
import { useStore } from '../../state/store';
import type { CalcMethod, ISODate } from '../../types';
import { Dialog, type DialogController } from '../../components/motion/Dialog';
import { Segmented } from '../../components/motion/Segmented';
import { NumberField } from '../../components/ui/fields';
import { Button, inputClass, selectClass, selectStyle } from '../../components/ui/primitives';

const CUSTOM = '__custom';

/**
 * Prayer time settings. Calculation runs entirely on the device: pick a city
 * (built in, works offline), use your current location, or type coordinates.
 * Manual times are always kept as the fallback.
 */
export function PrayerSettingsDialog({ dialog, date }: { dialog: DialogController; date: ISODate }) {
  const { data, actions } = useStore();
  const s = data.salahSettings;
  const preview = prayerTimesFor(s, date);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const cityValue = s.location ? (CITIES.find((c) => c.name === s.location?.name && c.lat === s.location.lat)?.name ?? CUSTOM) : '';

  const locate = () => {
    if (!('geolocation' in navigator)) {
      setGeoError('This browser can’t share your location. Pick a city instead.');
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        // Four decimals (~11 m) is plenty for prayer times and stays on this device.
        const round = (n: number) => Math.round(n * 1e4) / 1e4;
        actions.setSalahSettings({ mode: 'auto', location: { name: 'My location', lat: round(pos.coords.latitude), lng: round(pos.coords.longitude) } });
      },
      (err) => {
        setLocating(false);
        setGeoError(err.code === err.PERMISSION_DENIED ? 'Location permission was declined. Pick a city instead.' : 'Couldn’t get your location. Pick a city instead.');
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 3_600_000 },
    );
  };

  return (
    <Dialog dialog={dialog} title="Prayer times" description="Calculated on this device, so they work offline." width={540}>
      <div className="space-y-5">
        <Segmented<'auto' | 'manual'>
          ariaLabel="How prayer times are set"
          fill
          size="sm"
          value={s.mode}
          onChange={(mode) => actions.setSalahSettings({ mode })}
          options={[
            { value: 'auto', label: 'Calculate' },
            { value: 'manual', label: 'Set manually' },
          ]}
        />

        {s.mode === 'auto' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end gap-2">
              <label className="block min-w-[200px] flex-1">
                <span className="mb-1.5 block text-[13px] font-medium text-ink-soft">City</span>
                <select
                  className={selectClass}
                  style={selectStyle}
                  value={cityValue}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === CUSTOM) {
                      actions.setSalahSettings({ location: { name: 'Custom location', lat: s.location?.lat ?? 0, lng: s.location?.lng ?? 0 } });
                      return;
                    }
                    const city = CITIES.find((c) => c.name === v);
                    if (city) actions.setSalahSettings({ location: { name: city.name, lat: city.lat, lng: city.lng }, method: city.method });
                    else actions.setSalahSettings({ location: null });
                  }}
                >
                  <option value="">Choose a city…</option>
                  {CITIES.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                  <option value={CUSTOM}>{s.location && cityValue === CUSTOM ? s.location.name : 'Custom coordinates'}</option>
                </select>
              </label>
              <Button icon={locating ? LoaderCircle : LocateFixed} onClick={locate} disabled={locating} className={locating ? '[&>svg]:animate-spin' : ''}>
                Use my location
              </Button>
            </div>
            {geoError && (
              <p role="alert" className="text-xs text-rose-700">
                {geoError}
              </p>
            )}
            {cityValue === CUSTOM && s.location && (
              <div className="grid grid-cols-2 gap-2">
                <NumberField
                  label="Latitude"
                  value={s.location.lat}
                  onCommit={(lat) => lat !== null && s.location && actions.setSalahSettings({ location: { ...s.location, lat } })}
                  min={-90}
                  max={90}
                  suffix="°"
                />
                <NumberField
                  label="Longitude"
                  value={s.location.lng}
                  onCommit={(lng) => lng !== null && s.location && actions.setSalahSettings({ location: { ...s.location, lng } })}
                  min={-180}
                  max={180}
                  suffix="°"
                />
                <p className="col-span-2 text-xs text-muted">Negative for south and west. Your location stays on this device.</p>
              </div>
            )}
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-medium text-ink-soft">Calculation method</span>
              <select
                className={selectClass}
                style={selectStyle}
                value={s.method}
                onChange={(e) => actions.setSalahSettings({ method: e.target.value as CalcMethod })}
              >
                {CALC_METHODS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-ink-soft">Asr time</p>
              <Segmented<'standard' | 'hanafi'>
                ariaLabel="Asr calculation"
                fill
                size="sm"
                value={s.asr}
                onChange={(asr) => actions.setSalahSettings({ asr })}
                options={[
                  { value: 'standard', label: 'Standard', ariaLabel: 'Standard (Shafi‘i, Maliki, Hanbali)' },
                  { value: 'hanafi', label: 'Hanafi' },
                ]}
              />
            </div>
          </div>
        )}

        <div>
          <p className="mb-1.5 text-[13px] font-medium text-ink-soft">
            {s.mode === 'manual' ? 'Your prayer times' : 'Manual times'}
            {s.mode === 'auto' && <span className="font-normal text-muted"> · used if calculation isn’t possible</span>}
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {PRAYERS.map((p) => (
              <label key={p.id} className="block">
                <span className="mb-1 block text-xs text-muted">{p.label}</span>
                <input
                  type="time"
                  className={inputClass}
                  value={s.manualTimes[p.id]}
                  onChange={(e) => /^\d{2}:\d{2}$/.test(e.target.value) && actions.setManualPrayerTime(p.id, e.target.value)}
                />
              </label>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-subtle/60 px-3 py-2.5">
          <p className="mb-1 text-xs font-medium text-ink-soft">
            Times for this day {preview.source === 'auto' ? `in ${s.location?.name}` : '(manual)'}
          </p>
          <p className="tnum flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
            {PRAYERS.map((p) => (
              <span key={p.id}>
                <span className="text-muted">{p.label}</span> {formatTime(preview.hhmm[p.id])}
              </span>
            ))}
          </p>
          <p className="mt-1 text-[11.5px] text-muted">Shown in this device’s time zone.</p>
        </div>

        <div className="flex justify-end">
          <Button variant="primary" onClick={dialog.close}>
            Done
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
