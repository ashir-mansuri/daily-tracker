# Daily: routine, wellness, gym, meals & money tracker

React 19 + TypeScript + Tailwind CSS v4, with [Motion](https://motion.dev) for navigation and UI motion and `lucide-react` for icons.

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # typecheck + production build in dist/ (relative paths: any static host)
npm run build:single   # one self-contained dist/index.html (+ manifest and icons)
```

On first visit the app loads a realistic sample week. **Settings → General** can reload the sample or clear all data. Clearing keeps the exercise library, split templates and your settings.

## What's in it

| Tab | Highlights |
| --- | --- |
| Today | Greeting, day-type and training badges, week strip, completion % (schedule, skin & hair, trackers, habits), time-blocked schedule, trackers (supplements, water, reading, mood, energy), workout card with a one-tap complete toggle, reminders, habits, routine summary, intentions, notes |
| Calendar | Month grid with routine dots, bills due, finished workouts and events; day agenda; add events |
| Groceries & Meal Plan | Shopping list that guesses categories, weekly meal grid (a day-pill pager on phones with swipe), **Send ingredients to Groceries** with Undo |
| Skin & Hair | Four day types across Morning Skin, Night Skin and Hair columns |
| Gym | Split templates (Push, Pull, Legs, Upper, Lower, Full Body, Cardio & Mobility), weekly plan, live logger for strength (sets × reps × load in kg or lbs, rest timer, previous best), cardio (duration, distance, calories, interval timer) and mobility (rounds, hold timer), session notes, history |
| Products | Inventory by category, Got it / To buy. Flipping a To buy item to Got it offers to **log the expense in Money** |
| Money | Bills and expenses in INR, USD, EUR, GBP or CAD, converted to your display currency across KPI cards, the weekly chart and rolling numbers. Rows in another currency show a badge with the converted amount |

## Structure

```
src/
  App.tsx                   Shell: providers, hash-routed tabs (#today, #gym…), view transitions, dialogs
  config.ts                 Tabs, day types + 4-day cycle, categories, tones, icons
  types.ts                  The whole data model (AppData)
  data/sample.ts            Sample data, empty state, recipes
  data/gymLibrary.ts        Exercise library, split templates, weekly plan, sample sessions
  state/store.tsx           StoreProvider + the typed `actions` object (every mutation lives here)
  state/useMoney.ts         Display-currency helpers (convert, format, odometer format)
  state/sync.tsx            Google Drive sync state: connect, back up, restore, auto backup
  lib/currency.ts           Currencies, default rates, conversion, formatting
  lib/gym.ts                Loads (kg/lbs), previous best, session progress, templates → sessions
  lib/migrate.ts            Slice list + migration of older saved data
  lib/backup.ts             Backup file format, validation (parseBackup)
  lib/storage.ts            StorageAdapter (localStorage, in-memory fallback)
  lib/sync/googleDrive.ts   RemoteBackupAdapter for Google Drive (GIS token flow + Drive REST v3)
  lib/platform.ts           File save (incl. Claude artifact downloads), clipboard, standalone detection
  motion/                   Tokens (durations, curves, springs) and the reduced-motion switch
  components/               TopNav, WeekStrip, settings, motion primitives (Dialog, Popover, Segmented,
                            Check, Progress, RollingNumber, Toast, Toggle), UI primitives, money inputs
  views/                    today/, CalendarView, GroceriesView, SkinHairView, gym/, ProductsView, money/
public/                     manifest.json, app icons (192, 512, maskable, apple-touch-icon)
```

## Data, persistence and backends

Every key of `AppData` is a slice saved to `localStorage` as `daily-tracker:v1:<slice>`. Only changed slices are written, debounced 200 ms and flushed on `pagehide`. Older saved data is upgraded on load by `lib/migrate.ts`: bills and expenses get `currency: 'INR'`, and the gym library and recipes are added.

To use your own server as the main store, implement `StorageAdapter` (`load`, `save`, `clear`) and pass it in: `<StoreProvider storage={myAdapter}>`. For another backup target, implement `RemoteBackupAdapter` in `lib/sync/googleDrive.ts` (`connect`, `upload`, `download`…).

## Multi-currency

- The display currency and exchange rates are under **Settings → Currency**. Rates are stored as units per 1 USD and edited as "1 EUR = x INR". Defaults are mid-market rates from early December 2026. Nothing is fetched live.
- Each bill and expense stores its own `currency`. KPI cards, weekly totals, the chart, the budget line and the odometers all go through `useMoney().toDisplay()`.
- Each currency formats in its home locale: ₹1,24,900 · $1,249 · €1,249 · £1,249.

## Google Drive backup & sync

1. In Google Cloud Console, create a project, enable the **Google Drive API**, and set up the OAuth consent screen. Add yourself as a test user while the app is in testing.
2. Create an **OAuth client ID** of type *Web application*. Under **Authorized JavaScript origins**, add every origin that serves the app, e.g. `http://localhost:5173` and your deployed URL (such as `https://<you>.github.io`).
3. Put the client ID in `.env` as `VITE_GOOGLE_CLIENT_ID=…` (see `.env.example`), or paste it in **Settings → Backup & sync**.
4. Click **Connect Google Drive**, then **Sync / Back up now**. This writes `daily-tracker-backup.json`. **Restore from Drive** shows what the backup contains and asks before replacing local data. With **Back up automatically** on, a backup is uploaded 20 seconds after each change while the session is connected (tokens last about an hour).

The scope is `drive.file` by default: the app sees only files it created, and the backup is visible in your Drive. To use the hidden app-data folder instead, call `setMode('appdata')` from `useSync()`, or change the default in `state/sync.tsx`. `localStorage` stays the instant local cache.

Without Drive, **Export JSON**, **Copy JSON**, **Import file** and **Paste JSON** use the same backup format. Inside a Claude artifact preview, Google sign-in is blocked by the sandbox, so the Drive buttons are switched off there. Export uses the artifact's download capability.

## iPhone & PWA

- `manifest.json`, `apple-touch-icon.png` and the Apple web-app meta tags let you **Add to Home Screen** from Safari. The app then opens standalone with a warm status bar.
- The layout respects `env(safe-area-inset-*)`: header, side insets, the bottom quick-add bar, the rest timer and dialogs.
- On phones the tab strip scrolls with edge fades and centres the active tab. Money shows KPIs in a 2 × 2 grid with Weekly Spending first, and tapping a bar slides in that day's breakdown. Groceries shows a day-pill meal pager and a quick-add bar fixed at the bottom.
- There's no service worker, so the app needs a connection to load. Data is stored locally either way. Home Screen apps on iOS keep their own storage, separate from Safari, so back up or export before switching.

## Motion

- **Navigation:** one shared `layoutId` pill glides between tabs (also in segmented controls, the week strip and the meal day pills). It retargets mid-flight when you click quickly.
- **View transitions:** direction-aware slide plus fade with `popLayout`, so the new view starts at once. Exits are about 30% shorter than entrances.
- **Feedback:** checkmarks draw themselves, progress bars move by translate on springs, money and counts roll like odometers, toasts spring from the nearest edge, and the rest timer rises from the thumb zone.
- **Dialogs and menus:** dialogs grow from the click point, menus from their trigger's corner. Escape closes the top one, and focus returns to the trigger.
- **Reduced motion:** the OS setting or Settings → Reduce motion turns travel and scale into fades. Colour and state feedback stay.

## Deploying (e.g. GitHub Pages)

`npm run build` and publish `dist/`. Paths are relative (`base: './'`), so a project page like `https://<you>.github.io/daily-tracker/` works. Add that origin to your OAuth client for Drive sync.
