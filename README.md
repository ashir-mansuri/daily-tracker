## What's in it

| Tab | Highlights |
| --- | --- |
| Today | Greeting, day-type and training badges, week strip, completion % (schedule, skin & hair, trackers, habits), time-blocked schedule, trackers (supplements, water, reading, mood, energy), workout card with a one-tap complete toggle, a nutrition card (calories and protein against your targets, one-tap add from the meal plan or recent foods), reminders, habits, routine summary, intentions, notes |
| Calendar | Month grid with routine dots, bills due, finished workouts and events; day agenda; add events |
| Groceries & Meal Plan | Shopping list that guesses categories, weekly meal grid (a day-pill pager on phones with swipe), **Send ingredients to Groceries** with Undo |
| Skin & Hair | Four day types across Morning Skin, Night Skin and Hair columns |
| Salah | Fajr, Dhuhr, Asr, Maghrib and Isha as On time / Late (Qada) / Not yet, optional Sunnah, Tahajjud and Witr, a completion ring, 7-day consistency and streak, and prayer times calculated offline or set manually. Prayer reminders sit beside the tracker, and Today shows a quick Salah card once you use it |
| Body | **Food log**: quick-add meals with calories and protein (carbs, fat and fibre optional) by Breakfast / Lunch / Dinner / Snack, one-tap pre-fill from the day's meal plan or recent foods, and progress against your targets with what's left or over. **Daily health**: hydration, sleep hours and quality, readiness, soreness, stress, optional resting heart rate and steps, and a 7-day trend. **Body profile** (sex, age, height in cm or ft·in, weight and goal weight in kg or lbs shared with Gym, goal of Maintain / Fat loss / Lean gain, activity, blood group, optional measurements) with BMI and daily calorie, protein and hydration targets you can override. With a Female profile, the **Cycle, Ovulation & Period** tracker (cycle day and phase, ovulation day, fertile window, next period with countdown, two-month calendar, daily flow, cramps, mood and spotting). Cycle and custom reminders |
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
  data/wellness.ts          Prayers, methods, built-in cities, activity levels, cycle options, defaults, sample
  data/themes.ts            Theme list: Auto, Classic, Floral and the glass themes, with swatches
  state/store.tsx           StoreProvider + the typed `actions` object (every mutation lives here)
  state/useMoney.ts         Display-currency helpers (convert, format, odometer format)
  state/sync.tsx            Google Drive sync state: connect, back up, restore, auto backup
  state/notifications.tsx   Reminder scheduler, notification permission, service worker, chime
  lib/currency.ts           Currencies, default rates, conversion, formatting
  lib/gym.ts                Loads (kg/lbs), previous best, session progress, templates → sessions
  lib/body.ts               BMI, Mifflin–St Jeor calories, hydration, unit conversions
  lib/prayer.ts             Prayer times (adhan, offline), next prayer, streaks
  lib/period.ts             Cycle day, phases, ovulation, fertile window, predictions, gentle hints
  lib/periodImport.ts       Period history import (CSV or a report's history list)
  lib/reminders.ts          Reminder occurrences for a day
  lib/ics.ts                Calendar (.ics) export
  lib/validate.ts           Field-level validation of every slice (storage, imports, Drive restores)
  lib/migrate.ts            Slice list + migration of older saved data
  lib/backup.ts             Backup file format, validation (parseBackup)
  lib/storage.ts            StorageAdapter (localStorage, in-memory fallback)
  lib/sync/googleDrive.ts   RemoteBackupAdapter for Google Drive (GIS token flow + Drive REST v3)
  lib/platform.ts           File save (incl. Claude artifact downloads), clipboard, standalone detection
  motion/                   Tokens (durations, curves, springs), the reduced-motion switch, and gesture
                            physics (rubber band, fling projection, axis lock) for the phone menu
  components/               TopNav, WeekStrip, settings, motion primitives (Dialog, Popover, Segmented,
                            Check, Progress, RollingNumber, Toast, Toggle), UI primitives, money inputs
  components/FloralBackdrop.tsx   Theme switch, the floral background and the glass glow
  components/NavDrawer.tsx  Phone menu: top-left button and side drawer with every section
  components/ThemePicker.tsx   Theme swatches (Settings and the Body profile)
  views/                    today/, CalendarView, GroceriesView, SkinHairView, gym/, wellness/ (Salah + Body), ProductsView, money/
public/                     manifest.json, app icons (192, 512, maskable, apple-touch-icon), sw.js (notifications only)
```

## Data, persistence and backends

Every key of `AppData` is a slice saved to `localStorage` as `daily-tracker:v1:<slice>`. Only changed slices are written, debounced 200 ms and flushed on `pagehide`. Older saved data is upgraded on load by `lib/migrate.ts`: bills and expenses get `currency: 'INR'`, and the gym library and recipes are added.

To use your own server as the main store, implement `StorageAdapter` (`load`, `save`, `clear`) and pass it in: `<StoreProvider storage={myAdapter}>`. For another backup target, implement `RemoteBackupAdapter` in `lib/sync/googleDrive.ts` (`connect`, `upload`, `download`…).

## Multi-currency

- The display currency and exchange rates are under **Settings → Currency**. Rates are stored as units per 1 USD and edited as "1 EUR = x INR". Defaults are mid-market rates from early December 2026. Nothing is fetched live.
- Each bill and expense stores its own `currency`. KPI cards, weekly totals, the chart, the budget line and the odometers all go through `useMoney().toDisplay()`.
- Each currency formats in its home locale: ₹1,24,900 · $1,249 · €1,249 · £1,249.

## Wellness, Salah and cycle

- **Body profile** is stored in metric and shown in your units. The weight unit is the same setting as the Gym tab's. Calories use Mifflin–St Jeor × activity, then the goal: Maintain keeps upkeep, Fat loss is −500 kcal and Lean gain / Recomp +250 (never below 1,200 / 1,500 kcal). Protein is 1.6 g per kg to maintain (1.2 if sedentary), 2.0 g on fat loss (of your goal weight when it's lower) and 1.8 g on lean gain. Hydration is about 35 ml per kg plus extra for activity, and **Use as Today's goal** copies it into the Today water tracker. The pencil on each target sets your own number; **Use calculated** goes back. These are general estimates, not medical advice.
- **Food log** entries are stored per date in `nutritionEntries` (name, meal, kcal, protein, optional carbs, fat and fibre). Suggestions come from the meal plan for that weekday and from foods you logged in the last 120 days, so a dish you've logged once pre-fills its macros next time. Removing an entry offers Undo. **Daily health** factors live in the day's log (`byDate[date].health`), next to water.
- **Prayer times** are calculated on the device with [adhan](https://github.com/batoulapps/adhan-js) (MIT), so they work offline. Pick one of the built-in cities, use your location, or type coordinates, then a calculation method and Standard or Hanafi Asr. Without a location, or on polar days, the manual times are used. Times are shown in the device's time zone. Salah logs are stored per date (`salahByDate`), so history is kept.
- **Import period history** (Cycle card → Cycle settings, or the setup screen) adds past periods in one go without touching anything else. Choose a CSV with one start date per line (`period_start,period_days`, dates as `2026-12-10`, `10 Dec 2026` or `Dec 10, 2026`), or paste the history list copied from another tracker's report (`Nov 13 - Dec 9  6 Days  27 Days`; years are worked out back from today). You see a preview first, duplicates are skipped, and you can adopt the averages of the imported cycles. PDFs can't be read directly: copy their text or use a CSV.
- **Cycle tracking** appears when the profile is Female. Ovulation is estimated 14 days before the next period, and the fertile window runs from 5 days before to 1 day after. If no new period is logged after a full cycle, the app marks its dates as predicted. On period days, Today and Skin & Hair show a gentle hint. These are calendar estimates, not medical advice or contraception.
- **Themes** (Settings → General, or the Body profile card): **Auto**, **Classic**, **Floral** and five glass themes, **Fuchsia**, **Ocean**, **Emerald**, **Violet** and **Sunset**. With Auto, a Female profile switches to Floral: the canvas turns `#FCB0AC` with scattered flowers, cards stay solid white, and text sitting directly on the pink uses a deep rose (5.6:1 contrast).
- **Glass themes** put see-through frosted cards with thin white edges on a deep colour with a soft glow, use white text, and turn whatever is selected into a white pill. Headline numbers use a dot-matrix face ([Doto](https://fonts.google.com/specimen/Doto), OFL, bundled, 4 KB, fetched only when a glass theme is on). Pop-ups stay nearly opaque so they read over busy content. Each colour was checked at the brightest point of its cards: body text 6:1 to 9:1, secondary text at least 4.8:1. The flowers and the glow can't be tapped and stay still under reduced motion.

## Reminders & notifications

- Prayer reminders (at the time or 5–30 min before) are on the **Salah** tab. Reminders for the expected period, the ovulation window and your own reminders (title, time, repeat days) are on the **Body** tab. **Log your meals** and **Health check-in** are ready to switch on, and the add form has one-tap presets for hydration, meals and health check-ins.
- While the app is open, a due reminder shows an in-app alert, with an optional chime. Salah alerts have a one-tap **Prayed** button. With permission, the service worker (`public/sw.js`) also shows a system notification when the app is in the background. Each reminder fires once.
- **Allow notifications** asks for permission from a button tap, as iOS requires. On iPhone, notifications need the app added to the Home Screen first (Safari → Share → Add to Home Screen, iOS 16.4+); the card shows these steps.
- Browsers can't schedule notifications for a closed app without a push server. **Download calendar alerts (.ics)** adds the reminders to your phone's calendar instead (Salah for the next 30 days, the next three cycles, custom reminders as weekly repeats), so they alert on the lock screen. Download again after changing times.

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
- On phones the sections live in a **menu in the top-left corner**, next to the current section's name: tap it, or swipe in from the left edge or across the header. Tablets and desktop keep the tab row. Money shows KPIs in a 2 × 2 grid with Weekly Spending first, and tapping a bar slides in that day's breakdown. Groceries shows a day-pill meal pager and a quick-add bar fixed at the bottom.
- The service worker only handles notifications and caches nothing, so the app needs a connection to load. Data is stored locally either way. Home Screen apps on iOS keep their own storage, separate from Safari, so back up or export before switching.

## Motion

- **Navigation:** one shared `layoutId` pill glides between tabs (also in segmented controls, the week strip and the meal day pills). It retargets mid-flight when you click quickly. On tablets the tab row scrolls sideways only as far as needed to show the chosen tab.
- **Phone menu:** the drawer follows your finger, rubber-bands past fully open, and a flick carries it open or closed; the page recedes and dims behind it. One value drives the button, the drag and the release, so each can interrupt the other. Vertical scrolling and sideways swipers inside the page stay native. Esc, the close button or the dimmed page close it, and focus returns to the menu button.
- **View transitions:** direction-aware slide plus fade with `popLayout`, so the new view starts at once. Exits are about 30% shorter than entrances.
- **Feedback:** checkmarks draw themselves, progress bars move by translate on springs, money and counts roll like odometers, toasts spring from the nearest edge, and the rest timer rises from the thumb zone.
- **Dialogs and menus:** dialogs grow from the click point, menus from their trigger's corner. Escape closes the top one, and focus returns to the trigger.
- **Body:** choosing Female lifts the cycle card into place while the cards below glide to their new spots (position-only layout animation, so text never stretches), and the canvas fades to the floral theme. Calorie and protein totals roll like odometers, progress bars spring, food entries slide in and out of their meal group, and the 7-day trend bars grow from the baseline. Salah status pills glide between Not yet / On time / Late, and the row mark pops. The cycle-day highlight slides between day pills, and reminder switches spring.
- **Reduced motion:** the OS setting or Settings → Reduce motion turns travel and scale into fades. Colour and state feedback stay.

## Deploying (e.g. GitHub Pages)

`npm run build` and publish `dist/`. Paths are relative (`base: './'`), so a project page like `https://<you>.github.io/daily-tracker/` works. Add that origin to your OAuth client for Drive sync.
