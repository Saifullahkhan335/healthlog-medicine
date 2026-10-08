# HealthLog

A mobile-first health record: log your vitals, symptoms and medications in
seconds, see what they are doing over time, and walk into an appointment with a
report your doctor can read at a glance.

HealthLog is a **record-keeping tool, not a diagnostic one**. It shows general
reference ranges to help you spot a pattern worth mentioning — your clinician
sets your actual targets. Every screen that interprets a number says so.

## What it does today

This is Trail 1 of the product roadmap — the core loop of **capture → understand
→ share**, built end to end.

**Log**
- Blood pressure (with pulse), blood sugar, weight, heart rate, temperature and
  oxygen saturation, each with an optional note.
- Blood sugar carries its context (fasting, before/after a meal, bedtime), because
  the same number means different things at different times of day.
- Symptoms on a five-point scale worded per symptom — "Very severe" for a
  headache, "Very good" for mood.
- Every entry is timestamped, and any entry can be back-dated.

**Understand**
- Charts with the reference ranges shaded behind the data, and each point
  coloured by the band that individual reading falls in.
- Averages, highs, lows, time-in-range and a trend read per measure.
- Out-of-range readings collected into one "worth a second look" list.
- Logging streaks and days-logged counts.

**Share**
- A print-ready PDF: summary table first, then a chart and reading log per
  measure, then symptoms, medications with adherence, and the questions you want
  to ask. Sections are individually switchable.
- CSV export of everything, for a spreadsheet.
- Appointment prep: your last 30 days in one screen, plus a question checklist
  that flows into the report.

**Medications and reminders**
- Medications with dose, purpose, per-dose times and weekdays.
- Local notifications per dose, with taken / skipped logging and a 30-day
  adherence figure.
- Reminders to take readings, deep-linking straight into the matching log screen.

**Trust**
- Everything is stored on the device in SQLite. No account, no server, nothing
  uploaded — data leaves only through a share sheet you open yourself.
- Optional biometric / passcode lock, re-arming after time in the background.
- Local backup, "save a copy" through the share sheet, restore from a file, and
  a full delete.
- Larger-text setting on top of the OS size, 48dp tap targets, labelled status
  colours that never rely on hue alone, and accessibility labels throughout.

Deferred to later trails: Apple Health / Health Connect sync, Bluetooth devices,
multiple profiles and caregiver sharing, custom metrics, lab results, OCR, and
plain-language AI summaries. The schema already carries `profile_id` on every
row, so multi-profile is a switcher rather than a migration.

## Running it

```sh
npm install
npm run start:go   # Expo Go — scan the QR with your phone
npm run ios        # or: npm run android — a full development build
```

**Expo Go works.** Expo Go 57 ships every native module this app uses —
`react-native-svg`, `expo-sqlite`, `@react-native-community/datetimepicker`,
`expo-print`, `expo-sharing`, `expo-file-system`, `expo-local-authentication` and
`expo-haptics` — so the whole app is testable from a phone on the same Wi-Fi.

Two caveats in Expo Go:

- `expo-notifications` **throws at import** in Expo Go on Android (push support
  was removed in SDK 53). `src/lib/notifications.ts` therefore loads it lazily
  inside a `try`/`catch`: on iOS reminders work normally, on Android Expo Go they
  report themselves unavailable and every other feature keeps working. A static
  import would crash the app at startup — see `src/lib/__tests__/notifications.test.ts`.
- Tapping a reminder deep-links through the `healthlog://` scheme, which only
  exists in a development build.

A development build (`npm run ios`) is still what you want for release-shaped
testing — notifications on Android, the custom scheme, and the splash screen.

```sh
npm test          # unit tests for the reference ranges, stats and report output
npx tsc --noEmit  # types
npm run lint
```

### Known issue: the folder name contains a space

This project lives in a directory whose path contains a space
(`.../Coding/Medicine Record`). Several generated iOS build scripts do not quote
their paths, so the native build breaks in three separate places:

| Where | What breaks |
| --- | --- |
| `expo-constants/scripts/get-app-config-ios.sh` | `basename $PROJECT_DIR` word-splits, the guard sees `Medicine` instead of `Pods`, and the script silently exits without writing `app.config`. The app then throws *"expo-linking needs access to the expo-constants manifest"* on launch. |
| `EXConstants` pod script phase | `bash -l -c "$PODS_TARGET_SRCROOT/../scripts/get-app-config-ios.sh"` — the inner path is unquoted. |
| React Native's *Bundle React Native code and images* phase | `` `"$NODE_BINARY" --print "…react-native-xcode.sh"` `` executes an unquoted command substitution. |

**The fix is to rename the directory so the path has no spaces** (for example
`Medicine-Record`), then `rm -rf ios && npm run ios`. Everything above is
generated code — patching it works until the next `npx expo prebuild` or
`npm install` wipes it.

`pod install` on this machine also needs the macOS SDK pinned to Xcode's, because
the Command Line Tools SDK at `/Library/Developer/CommandLineTools/SDKs` is
unreadable by Xcode's linker:

```sh
SDKROOT=$(xcrun --sdk macosx --show-sdk-path) npx expo run:ios
```

**Web** builds as a static export (`npx expo export --platform web`) and the
platform-specific fallbacks are in place, but `expo start --web` currently fails
to bundle: `expo-sqlite`'s web support is alpha and its worker chunk does not
resolve in the dev server. Treat native as the target.

## How the code is laid out

```
src/
  app/            Routes (expo-router). Native tabs: Today, Trends, Medications,
                  Reports, Browse — each a large-title stack in (tabs)/(name)/.
  components/
    ui/           Design-system primitives (Screen, Card, ListGroup, Button, …)
    charts/       SVG line chart, sparkline, progress rings, distribution bar
    home/         Dashboard pieces
    navigation/   Shared navigation-bar styles and bar buttons
    onboarding/   First-run flow
  data/           SQLite access + React hooks, one module per table
  lib/            Domain logic: metrics registry, stats, report, notifications
  constants/      Design tokens
  hooks/          Theme, colour scheme, clock
```

**The look follows Apple's apps.** Surfaces and labels use the iOS system
palette (`src/constants/theme.ts`); each measure and feature wears one category
colour, assigned in `src/lib/tones.ts`, so blood pressure is pink on its tile,
card, chart and list row alike. Icons come from one registry
(`src/lib/icons.ts`): SF Symbols on iOS, Material Symbols on Android, and the
hand-drawn SVG set on web. The tab bar is the platform's own (`NativeTabs`), so
it picks up Liquid Glass on iOS 26.

Two things are worth knowing before changing anything:

**Readings are stored in canonical units** (mmHg, mg/dL, kg, °C, bpm, %) and
converted only for display, so switching units never rewrites data.
`src/lib/metrics.ts` is the single source of truth for fields, reference bands
and conversions — add a metric there and it appears in logging, charts, reports
and Learn.

**Reads go through `useQuery`** (`src/data/store.ts`), keyed by a descriptive
string; any write calls `notifyDataChanged()` and every mounted query refetches.
Small tables, no invalidation rules to get wrong.
