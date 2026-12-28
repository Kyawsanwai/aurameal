# SculptScan Android Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build **SculptScan**, a personal Android AI Food & De-Bloat Scanner APK with a 3-step onboarding screen, Gemini Vision structured meal analysis, live portion/ingredient editing, and daily macro/electrolyte tracking, using real free-tier components from affectUI, beUI, Libraries.dev, and HorizonX Drops.

**Architecture:** Vite + React 19 + TypeScript + Tailwind CSS v4 web app wrapped in Capacitor 7 for native Android camera/gallery, `SharedPreferences` storage, haptics, dark edge-to-edge status bar, and hardware back button handling. Pure TypeScript domain modules (`nutrition`, `storage`, `image`, `gemini`) carry unit tests under Vitest, while thin React screens compose the four UI ecosystems under a strict single-WebGL2-canvas rule (`PlasmaOrb` only).

**Tech Stack:** React 19, Vite, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), `@fontsource/inter`, Capacitor 7 (`core`, `cli`, `android`, `camera`, `preferences`, `haptics`, `status-bar`, `app`), affectUI (`@affectui/*`), beUI (`@beui/*` + `motion` + `lucide-react` + `clsx` + `tailwind-merge`), HorizonX Drops (`plasma-orb`), Libraries.dev (`thinking-orbs` `0.3.2`, `border-beam` `1.4.1`), Vitest + Testing Library + jsdom, Java 21 + Android SDK 35.

**Spec:** [docs/superpowers/specs/2026-12-28-sculptscan-android-design.md](../specs/2026-12-28-sculptscan-android-design.md)

## Global Constraints

- Workspace path: `/Users/kyawsanwai/Downloads/Scan App ` (trailing space — always quote paths in shell commands; never silently move files outside this directory if Gradle rejects it).
- Android config: App ID `com.sculptscan.app`, Name `SculptScan`, `minSdkVersion 26`, `compileSdkVersion 35`, `targetSdkVersion 35`, `INTERNET` + optional `CAMERA` (`android:required="false"`).
- Security & backups: `android:allowBackup="false"`, `android:fullBackupContent="false"`, API 31+ `dataExtractionRules` excluding backup & device transfer; zero hardcoded/committed API keys; send Gemini API key via `x-goog-api-key` HTTP header only.
- Edge-to-edge: Capacitor 7 `android.adjustMarginsForEdgeToEdge: "force"`, status bar background `#090A0F` with light icons, CSS `env(safe-area-inset-*)` padding fallback for web previews.
- Local toolchain: Java 21.0.9 LTS and Android SDK at `/Users/kyawsanwai/Library/Android/sdk` (`android/local.properties` or `ANDROID_HOME`).
- Mandatory free-tier components from all 4 ecosystems (no paid items):
  - **HorizonX Drops** (`https://horizonx.so/r/plasma-orb.json`): `PlasmaOrb` (`state?: 'idle' | 'listening' | 'thinking' | 'speaking' | 'error'`), `160×160px`, **sole WebGL2 canvas** in the app, unmounted off Onboarding Step 1 and Scan Ready, CSS radial-glow fallback when WebGL2 is unavailable or `prefers-reduced-motion: reduce`.
  - **Libraries.dev** (npm): `thinking-orbs` (`ThinkingOrb`, mounted **only after 2000ms** wait inside `DynamicIsland`) and `border-beam` (`BorderBeam`, activated **only after 3000ms** wait wrapping staged photo card, separate element from `ThinkingOrb`). `img-fx` is intentionally omitted.
  - **affectUI** (`@affectui` = `https://www.affectui.com/r/{name}.json`): `progress-tracker`, `toggle-group`, `number-ticker`, `tips-panel`, `dialog`, `text-field`, `number-input`, `badge`, `button`, `card`, `empty-state`.
  - **beUI** (`@beui` = `https://beui.dev/r/{name}.json`): `expandable-tabs`, `dynamic-island`, `swipeable-list`, `donut-chart`, `morphing-lightbox`, plus `https://beui.dev/r/theme.json`.
- Registry fallback rule: fix minor Vite shims (`"use client"`, `@/` aliases) first; if a named component fails compatibility or fights touch scrolling in Android WebView, substitute the closest free component from the **same** library; stop only if an entire library cannot run.
- Defaults & thresholds:
  - Daily targets: `1600 kcal` (`500–8000`), `110 g` protein (`20–400`), `1800 mg` sodium cap (`500–6000`; amber `>= 80%`, rose `> 100%`), `3500 mg` potassium goal (`500–10000`).
  - `Na:K` ratio (`sodium / potassium`): emerald `< 0.6`, amber `0.6–1.0`, rose `> 1.0`, neutral `—` when potassium `=== 0`.
  - Gemini model: default `gemini-3-flash-preview`, quick preset `gemini-2.5-flash`, custom text override.
  - `bellyFatScore`: integer `1–10` (`10` = optimal lean high-protein high-fiber deficit meal, `1` = calorie-dense/refined worst fit).
  - Post-edit AI ratings: preserve baseline `bloatRisk`, `bellyFatScore`, `smartTweaks` with `"Adjusted from original scan"` badge; recalculate numeric totals & sodium warning live.
  - Context pills: `Homemade`, `Restaurant`, `With Broth/Sauce`, `Fried`, `Low Salt`.
  - Portion slider: `0.5x–2.0x`, step `0.1x`, default `1.0x`, ticks at `0.5x`, `1x`, `1.5x`, `2x`.
  - Image compression: analysis payload `1024px` max side JPEG `0.85` (in-memory only); stored thumbnail `160px` max side JPEG `0.70` (`56×56px` compact row image on Today; no blurry full-screen zoom).
  - Persistence keys: `sculptscan_logs_YYYY-MM-DD` (local device calendar date, never UTC), `sculptscan_targets`, `sculptscan_settings` (`{ apiKey, model, onboardingCompleted }`).
  - Palette & type: `#090A0F` canvas, `#12141D` cards, `rgba(255,255,255,0.08)` borders, `#34D399` emerald, `#F59E0B` amber, `#F43F5E` rose, `#38BDF8`/`#818CF8` cyan/indigo, bundled `@fontsource/inter`, `tabular-nums`.

## Review Focus

1. **Late-night / non-UTC local date keys:** `getLocalDateKey(date)` must format `YYYY-MM-DD` from local `getFullYear()`/`getMonth()`/`getDate()`, never `toISOString()` (pinned in Task 3 test).
2. **Repeated ingredient gram edits & zero-`baseGrams` items:** Scaling must always multiply immutable `base*` fields by `grams / baseGrams` (never cumulative deltas), and `baseGrams <= 0` must keep base macros untouched instead of returning `NaN`/`Infinity` (pinned in Task 2 test).
3. **Gemini error classification & mid-backoff cancellation:** HTTP `400`/`401`/`403`/`404` must fail fast with friendly messages; `429`/`5xx`/network/timeout retry up to 3 times with exponential backoff; caller `AbortSignal` must cancel immediately even during backoff sleep (pinned in Task 4 test).
4. **Corrupt persisted JSON recovery:** Malformed JSON or wrong-shape objects in `sculptscan_logs_*`, `sculptscan_targets`, or `sculptscan_settings` must fall back cleanly to defaults without throwing or white-screening (pinned in Task 3 test).
5. **Timed AI visual effects & single-WebGL rule:** `ThinkingOrb` stays unmounted below `2000ms`, `BorderBeam` stays inactive below `3000ms`, and `PlasmaOrb` unmounts immediately when leaving Onboarding Step 1 or Scan Ready (pinned in Task 5 & Task 6 tests).

---

## File Structure

- `package.json`, `vite.config.ts`, `tsconfig.json`, `components.json`, `index.html`, `src/main.tsx`, `src/index.css`, `src/test/setup.ts` — scaffold, `@/` alias, Vitest jsdom config, dark obsidian tokens + registry setup
- `src/components/ui/*`, `src/components/motion/*`, `src/components/charts/*`, `src/lib/ease.ts`, `src/lib/utils.ts`, `src/lib/i18n.tsx`, `src/lib/touch.ts`, `src/lib/layers.ts`, `src/lib/focusable.ts`, `src/lib/scroll-lock.ts`, `src/lib/presence-gate.tsx`, `src/lib/hooks/*`, `src/components/drops/plasma-orb/*` — verbatim free components installed from affectUI, beUI, and HorizonX Drops
- `src/types/nutrition.ts` — shared TypeScript types and constants (default targets, context tags, model presets, bounds)
- `src/lib/nutrition.ts` & `src/lib/nutrition.test.ts` — pure scaling, totals, sodium threshold, `Na:K` ratio, formatting helpers
- `src/lib/storage.ts` & `src/lib/storage.test.ts` — local date keys, `@capacitor/preferences` adapter with `localStorage` fallback, typed CRUD & corrupt-JSON guards
- `src/lib/native.ts` — safe Capacitor wrappers (Haptics, StatusBar, Back button listener)
- `src/lib/image.ts` & `src/lib/image.test.ts` — offscreen canvas resize/JPEG compression helpers + Capacitor Camera / web file-input capture
- `src/lib/gemini.ts` & `src/lib/gemini.test.ts` — strict `responseSchema`, `x-goog-api-key` call, runtime sanitizer, `fetchWithRetry` backoff/timeout/abort
- `src/components/OrbHero.tsx` — WebGL2 capability + `prefers-reduced-motion` guard wrapping HorizonX `PlasmaOrb` with CSS glow fallback
- `src/components/OnboardingFlow.tsx` & `src/components/OnboardingFlow.test.tsx` — 3-step onboarding (`ProgressTracker`, `OrbHero`, `NumberInput` targets, masked `TextField` API key + Skip)
- `src/components/SettingsDialog.tsx` — affectUI `Dialog` for API key, model presets/custom field, target bounds, Reset Defaults, Replay Onboarding
- `src/components/IngredientEditDialog.tsx` — affectUI `Dialog` for editing base gram weight (`1–2500 g`) with live scaled preview
- `src/components/ScanTab.tsx` — Ready (`OrbHero`), Staged (`ToggleGroup`, `TextField`, `MorphingLightbox`), Analyzing (`BorderBeam` >3s, Retry/Cancel), Results (`NumberTicker`, portion slider, `SwipeableList`, `TipsPanel`, `"Adjusted from original scan"` badge)
- `src/components/TodayTab.tsx` — local date header, `Na:K` ratio badge, `DonutChart`, 4 progress bars with sodium thresholds, `SwipeableList` logged meals (`56×56px` thumbnails), `EmptyState`, 5s Undo toast
- `src/App.tsx` & `src/App.test.tsx` — root shell managing onboarding gate, `DynamicIsland` (`ThinkingOrb` >2s), `ExpandableTabs`, global Undo toast, Settings/Lightbox state, Android Back priority stack
- `capacitor.config.ts`, `android/local.properties`, `android/variables.gradle`, `android/app/src/main/AndroidManifest.xml`, `android/app/src/main/res/xml/data_extraction_rules.xml` — Android Capacitor platform config & backup exclusions

---

### Task 1: Project Scaffold, 4-Library Component Installation & Dark Token Bridge

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `components.json`, `index.html`, `src/main.tsx`, `src/index.css`, `src/test/setup.ts`
- Create (via shadcn CLI / registry fetch): `src/components/ui/*` (11 affectUI items), `src/components/motion/*` + `src/components/charts/*` + `src/lib/*` (5 beUI items), `src/components/drops/plasma-orb/*` (HorizonX Drops)

**Interfaces:**
- Produces: working `@/` alias pointing to `src/`, Tailwind v4 dark obsidian CSS variables harmonized with affectUI & beUI tokens, Vitest jsdom runner (`npm test`), and verified exports from all 4 libraries.

- [ ] **Step 1: Scaffold Vite React-TS app files and install runtime + dev dependencies**

Initialize project in `/Users/kyawsanwai/Downloads/Scan App ` without overwriting `docs/`. Install:
- Runtime: `react@^19`, `react-dom@^19`, `@fontsource/inter`, `motion`, `lucide-react`, `clsx`, `tailwind-merge`, `border-beam@1.4.1`, `thinking-orbs@0.3.2`, `@capacitor/core@^7`, `@capacitor/camera@^7`, `@capacitor/preferences@^7`, `@capacitor/haptics@^7`, `@capacitor/status-bar@^7`, `@capacitor/app@^7`
- Dev: `vite`, `@vitejs/plugin-react`, `typescript`, `@types/react`, `@types/react-dom`, `tailwindcss@^4`, `@tailwindcss/vite`, `@capacitor/cli@^7`, `@capacitor/android@^7`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`

Configure `tsconfig.json` (`strict: true`, `"paths": { "@/*": ["./src/*"] }`), `vite.config.ts` (`@tailwindcss/vite`, `@vitejs/plugin-react`, `@` alias, Vitest config with `environment: "jsdom"`, `setupFiles: "./src/test/setup.ts"`), `index.html` (viewport-fit=cover, dark background `#090A0F`, title `SculptScan`), and `src/test/setup.ts` (imports `@testing-library/jest-dom/vitest`, stubs `matchMedia` if missing).

- [ ] **Step 2: Configure `components.json` and install all 4-library free components**

Create `components.json` registering:
```json
"registries": {
  "@affectui": "https://www.affectui.com/r/{name}.json",
  "@beui": "https://beui.dev/r/{name}.json"
}
```
Install via `npx shadcn@latest add --yes`:
- affectUI (11): `@affectui/progress-tracker`, `@affectui/toggle-group`, `@affectui/number-ticker`, `@affectui/tips-panel`, `@affectui/dialog`, `@affectui/text-field`, `@affectui/number-input`, `@affectui/badge`, `@affectui/button`, `@affectui/card`, `@affectui/empty-state`
- beUI (5 + theme): `https://beui.dev/r/theme.json`, `@beui/expandable-tabs`, `@beui/dynamic-island`, `@beui/swipeable-list`, `@beui/donut-chart`, `@beui/morphing-lightbox`
- HorizonX Drops (1): `https://horizonx.so/r/plasma-orb.json` (ensure files land under `src/components/drops/plasma-orb/` or update import path consistently).

If `shadcn` CLI skips or errors on any file path, fetch that exact registry JSON directly with Node and write its `files[].content` into the matching `src/` path (keep the original component code intact). Strip any incompatible `next/*` import if present (none detected during spec check) and verify `npx tsc --noEmit` passes.

- [ ] **Step 3: Harmonize dark obsidian theme tokens in `src/index.css` and `src/main.tsx`**

Import `@fontsource/inter/400.css`, `500.css`, `600.css`, `700.css` in `src/main.tsx`. In `src/index.css`, keep Tailwind v4 `@import "tailwindcss";` + beUI theme tokens, set `color-scheme: dark`, body background `#090A0F`, surface tokens `#12141D`, border `rgba(255,255,255,0.08)`, semantic accents (`#34D399`, `#F59E0B`, `#F43F5E`, `#38BDF8`, `#818CF8`), safe-area utility vars, and override affectUI CSS custom properties under `:root, .dark` so every installed component renders cohesively on dark obsidian.

- [ ] **Step 4: Verify TypeScript, build, and Vitest smoke run**

Run: `npx tsc --noEmit && npm run build`
Expected: exit `0`, zero TypeScript or Vite bundling errors, `dist/` created cleanly.

- [ ] **Step 5: Commit**

```bash
git init && git add -A && git commit -m "chore: scaffold Vite React Capacitor app and install UI registries"
```

---

### Task 2: Domain Types & Nutrition Math Engine

**Files:**
- Create: `src/types/nutrition.ts`
- Create: `src/lib/nutrition.ts`
- Test: `src/lib/nutrition.test.ts`

**Interfaces:**
- Produces (`src/types/nutrition.ts`):
  - `ContextTag = "Homemade" | "Restaurant" | "With Broth/Sauce" | "Fried" | "Low Salt"`
  - `ConfidenceLevel = "High" | "Medium" | "Low"`
  - `BloatRiskLevel = "Low" | "Moderate" | "High"`
  - `MacroTotals = { calories: number; protein: number; carbs: number; fat: number; fiber: number; sodium: number; potassium: number }`
  - `IngredientItem = MacroTotals & { id: string; name: string; grams: number; baseGrams: number; baseCalories: number; baseProtein: number; baseCarbs: number; baseFat: number; baseFiber: number; baseSodium: number; basePotassium: number }`
  - `MealAnalysis = { mealName: string; confidence: ConfidenceLevel; items: IngredientItem[]; rawTotals: MacroTotals; bloatRisk: { level: BloatRiskLevel; reason: string }; bellyFatScore: { score: number; reason: string }; smartTweaks: string[] }`
  - `LoggedMeal = { id: string; mealName: string; loggedAt: string; portion: number; adjusted: boolean; totals: MacroTotals; bloatRisk: { level: BloatRiskLevel; reason: string }; bellyFatScore: { score: number; reason: string }; contextTags: ContextTag[]; note: string; thumbnailDataUrl: string }`
  - `DailyTargets = { calories: number; protein: number; sodium: number; potassium: number }`
  - `AppSettings = { apiKey: string; model: string; onboardingCompleted: boolean }`
  - Constants: `CONTEXT_TAGS`, `DEFAULT_TARGETS = { calories: 1600, protein: 110, sodium: 1800, potassium: 3500 }`, `TARGET_BOUNDS`, `DEFAULT_MODEL = "gemini-3-flash-preview"`, `PRESET_MODELS = ["gemini-3-flash-preview", "gemini-2.5-flash"]`, `DEFAULT_SETTINGS`.
- Produces (`src/lib/nutrition.ts`):
  - `clampGrams(grams: number): number` (`1..2500`)
  - `scaleIngredient(item: IngredientItem, nextGrams: number): IngredientItem`
  - `computeMealTotals(items: IngredientItem[], rawTotals: MacroTotals, portionMultiplier: number, fallbackToRaw?: boolean): MacroTotals`
  - `computeDailyTotals(meals: LoggedMeal[]): MacroTotals`
  - `getSodiumStatus(sodiumMg: number, capMg: number): "ok" | "warning" | "exceeded"`
  - `computeNaKRatio(sodiumMg: number, potassiumMg: number): { ratio: number | null; tone: "neutral" | "good" | "warning" | "danger"; label: string }`
  - `computeMacroCalorieSplit(totals: MacroTotals): { proteinKcal: number; carbsKcal: number; fatKcal: number; totalKcal: number }`
  - `formatWhole(value: number): string`, `formatGram(value: number): string`

- [ ] **Step 1: Write failing tests in `src/lib/nutrition.test.ts`**

Include tests covering:
- `scaleIngredient` repeated edits (`100g → 150g → 75g → 100g`) returning exact original `base*` values with zero rounding drift.
- `scaleIngredient` with `baseGrams: 0` keeping original macros untouched and updating only clamped `grams`.
- `scaleIngredient` clamping inputs below `1` to `1` and above `2500` to `2500`.
- `computeMealTotals` sums remaining items multiplied by `portionMultiplier` when `fallbackToRaw` is `false` (so deleting the last ingredient yields all zeros), and multiplies `rawTotals` by `portionMultiplier` only when `items` is empty and `fallbackToRaw` is `true` (Gemini returned no itemized ingredients).
- `computeDailyTotals` summing unrounded values across multiple `LoggedMeal` entries.
- `getSodiumStatus(1439, 1800) === "ok"`, `getSodiumStatus(1440, 1800) === "warning"` (`80%`), `getSodiumStatus(1800, 1800) === "warning"`, `getSodiumStatus(1801, 1800) === "exceeded"`.
- `computeNaKRatio`: `potassium === 0` → `{ ratio: null, tone: "neutral", label: "—" }`; `0.5` → `"good"`; `0.6` and `1.0` → `"warning"`; `1.01` → `"danger"`.
- `formatGram(12.0) === "12"` and `formatGram(12.34) === "12.3"`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/nutrition.test.ts`
Expected: FAIL (missing modules `src/types/nutrition.ts` / `src/lib/nutrition.ts`).

- [ ] **Step 3: Implement `src/types/nutrition.ts` and `src/lib/nutrition.ts`**

Keep internal values unrounded floating-point; round only inside display formatters (`formatWhole` / `formatGram`). Export exact signatures listed in **Interfaces**.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/nutrition.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/types/nutrition.ts src/lib/nutrition.ts src/lib/nutrition.test.ts
git commit -m "feat: add nutrition types and pure macro scaling engine"
```

---

### Task 3: Persistence Layer & Native Helpers

**Files:**
- Create: `src/lib/storage.ts`
- Create: `src/lib/native.ts`
- Test: `src/lib/storage.test.ts`

**Interfaces:**
- Consumes: `AppSettings`, `DailyTargets`, `LoggedMeal`, `DEFAULT_SETTINGS`, `DEFAULT_TARGETS`, `TARGET_BOUNDS` from `src/types/nutrition.ts`.
- Produces (`src/lib/storage.ts`):
  - `StorageAdapter = { get(key: string): Promise<string | null>; set(key: string, value: string): Promise<void>; remove(key: string): Promise<void> }`
  - `getLocalDateKey(date?: Date): string` (`YYYY-MM-DD` in local timezone, e.g. `2026-12-28`)
  - `getLogsKey(dateKey: string): string` (`sculptscan_logs_${dateKey}`)
  - `SETTINGS_KEY = "sculptscan_settings"`, `TARGETS_KEY = "sculptscan_targets"`
  - `clampTargets(input: Partial<DailyTargets>): DailyTargets`
  - `loadSettings(adapter?: StorageAdapter): Promise<AppSettings>`
  - `saveSettings(settings: AppSettings, adapter?: StorageAdapter): Promise<void>`
  - `loadTargets(adapter?: StorageAdapter): Promise<DailyTargets>`
  - `saveTargets(targets: DailyTargets, adapter?: StorageAdapter): Promise<void>`
  - `loadLogs(dateKey: string, adapter?: StorageAdapter): Promise<LoggedMeal[]>`
  - `addMealLog(dateKey: string, meal: LoggedMeal, adapter?: StorageAdapter): Promise<LoggedMeal[]>`
  - `deleteMealLog(dateKey: string, mealId: string, adapter?: StorageAdapter): Promise<LoggedMeal[]>`
  - `restoreMealLog(dateKey: string, meal: LoggedMeal, index: number, adapter?: StorageAdapter): Promise<LoggedMeal[]>`
  - Default adapter uses `@capacitor/preferences` when `Capacitor.isNativePlatform()` is true, else `window.localStorage` (guarded cleanly if unavailable).
- Produces (`src/lib/native.ts`):
  - `hapticSelection(): Promise<void>`
  - `hapticSuccess(): Promise<void>`
  - `hapticImpactLight(): Promise<void>`
  - `configureStatusBar(): Promise<void>` (dark style + `#090A0F` background on native Android; no-op on web)
  - `registerBackButtonHandler(handler: () => boolean): Promise<() => void>` (returns `true` if handled, calls `App.exitApp()` when `false`)

- [ ] **Step 1: Write failing tests in `src/lib/storage.test.ts`**

Using an in-memory `StorageAdapter` mock, assert:
- `getLocalDateKey(new Date(2026, 11, 28, 23, 55, 0))` returns `"2026-12-28"` and `new Date(2026, 0, 1, 0, 10, 0)` returns `"2026-01-01"` regardless of UTC offset.
- `loadSettings` returns `DEFAULT_SETTINGS` when missing, recovers cleanly from corrupt JSON (`"{broken"`), and preserves `onboardingCompleted: true` + `apiKey` + `model` after `saveSettings`.
- `loadTargets` clamps out-of-range stored numbers (`calories: 10` → `500`, `sodium: 99999` → `6000`) and recovers from corrupt JSON.
- `loadLogs` returns `[]` on corrupt JSON or non-array payloads.
- `addMealLog` prepends newest meal (reverse-chronological), `deleteMealLog` removes by `id`, `restoreMealLog` restores deleted meal at its original index.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/storage.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/storage.ts` and `src/lib/native.ts`**

Wrap every Capacitor plugin call in `if (Capacitor.isNativePlatform())` + `try/catch` so web preview and jsdom tests never throw. Guard all `JSON.parse` calls and validate object shapes before returning.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/storage.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/storage.ts src/lib/native.ts src/lib/storage.test.ts
git commit -m "feat: add Preferences persistence adapter and safe Capacitor helpers"
```

---

### Task 4: Image Processing & Gemini Vision Client

**Files:**
- Create: `src/lib/image.ts`
- Create: `src/lib/gemini.ts`
- Test: `src/lib/image.test.ts`
- Test: `src/lib/gemini.test.ts`

**Interfaces:**
- Consumes: `ContextTag`, `MealAnalysis`, `IngredientItem`, `MacroTotals` from `src/types/nutrition.ts`.
- Produces (`src/lib/image.ts`):
  - `ProcessedPhoto = { analysisDataUrl: string; analysisBase64: string; thumbnailDataUrl: string; width: number; height: number }`
  - `computeScaledSize(width: number, height: number, maxSide: number): { width: number; height: number }`
  - `stripDataUrlPrefix(dataUrl: string): string`
  - `processImageBlob(blob: Blob): Promise<ProcessedPhoto>` (`1024px` JPEG `0.85` + `160px` JPEG `0.70`)
  - `captureMealPhoto(source: "camera" | "gallery"): Promise<ProcessedPhoto | null>` (uses `@capacitor/camera` `CameraResultType.DataUrl` with `CameraDirection.Rear` for camera on native Android; returns `null` when user cancels; throws structured `{ code: "permission_denied" | "failed", message: string }`)
  - `processImageFile(file: File): Promise<ProcessedPhoto>` (web fallback helper)
- Produces (`src/lib/gemini.ts`):
  - `GeminiErrorCode = "missing_key" | "invalid_key" | "invalid_model" | "rate_limited" | "server" | "network" | "timeout" | "bad_response" | "aborted"`
  - `GeminiError extends Error` with `code: GeminiErrorCode` and `status?: number`
  - `buildAnalysisPrompt(contextTags: ContextTag[], note: string): string`
  - `RESPONSE_SCHEMA` (strict Gemini JSON schema matching handover)
  - `validateMealAnalysis(raw: unknown): MealAnalysis`
  - `fetchWithRetry(url: string, init: RequestInit, opts?: { maxRetries?: number; timeoutMs?: number; onRetry?: (attempt: number, max: number) => void; signal?: AbortSignal }): Promise<Response>`
  - `analyzeMealWithGemini(params: { apiKey: string; model: string; imageBase64: string; contextTags: ContextTag[]; note: string; signal?: AbortSignal; onRetry?: (attempt: number, max: number) => void }): Promise<MealAnalysis>`

- [ ] **Step 1: Write failing tests in `src/lib/image.test.ts` and `src/lib/gemini.test.ts`**

`image.test.ts`:
- `computeScaledSize(2048, 1024, 1024)` → `{ width: 1024, height: 512 }`
- `computeScaledSize(600, 800, 1024)` → `{ width: 600, height: 800 }` (never upscales)
- `computeScaledSize(1200, 1600, 160)` → `{ width: 120, height: 160 }`
- `stripDataUrlPrefix("data:image/jpeg;base64,abc123")` → `"abc123"`

`gemini.test.ts`:
- `validateMealAnalysis` populates immutable `base*` values from Gemini items, clamps negative numbers and `NaN` to `0`, clamps `bellyFatScore.score` `15 → 10` and `0 → 1`, normalizes unknown `confidence`/`bloatRisk.level`, rejects non-object or missing `mealName` with `GeminiError("bad_response")`.
- `analyzeMealWithGemini` calls `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent` with `x-goog-api-key` header (NOT `?key=` query param), `responseMimeType: "application/json"`, `temperature: 0.2`, `responseSchema`, context tags, and note.
- `fetchWithRetry`: fails fast on `400`/`401`/`403` (`invalid_key`, 1 fetch call) and `404` (`invalid_model`, 1 fetch call); retries `429` and `503` up to 3 times (`onRetry` called `1,2,3`) using fake timers; throws `GeminiError("aborted")` immediately when `signal` aborts mid-backoff sleep; throws `GeminiError("timeout")` on hung request after `timeoutMs`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/image.test.ts src/lib/gemini.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/image.ts` and `src/lib/gemini.ts`**

Use `canvas.toDataURL("image/jpeg", quality)` in `processImageBlob` and clean up object URLs/Image references. In `fetchWithRetry`, use exponential backoff (`1000 * 2 ** (attempt - 1)` + small jitter capped cleanly), compose user `signal` with a per-attempt `30_000ms` timeout `AbortController`, and make the sleep Promise reject immediately on `abort`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/image.test.ts src/lib/gemini.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/image.ts src/lib/image.test.ts src/lib/gemini.ts src/lib/gemini.test.ts
git commit -m "feat: add image compression pipeline and Gemini Vision client"
```

---

### Task 5: OrbHero, 3-Step Onboarding Flow & Settings Dialog

**Files:**
- Create: `src/components/OrbHero.tsx`
- Create: `src/components/OnboardingFlow.tsx`
- Create: `src/components/SettingsDialog.tsx`
- Test: `src/components/OnboardingFlow.test.tsx`

**Interfaces:**
- Consumes: `PlasmaOrb` + `PlasmaOrbState` (HorizonX Drops), `ProgressTracker` / `ProgressStep`, `NumberInput`, `TextField`, `Badge`, `Button`, `Card`, `Dialog` (affectUI), `AppSettings`, `DailyTargets`, `DEFAULT_TARGETS`, `TARGET_BOUNDS`, `PRESET_MODELS`, `DEFAULT_MODEL`.
- Produces:
  - `OrbHero({ state, size = 160, className }): JSX.Element` — checks `prefers-reduced-motion: reduce` and `canvas.getContext("webgl2")`; renders `PlasmaOrb` with capped container (`size×sizepx`) when supported, else CSS radial glow div with `data-testid="orb-fallback"`.
  - `OnboardingFlow({ initialSettings, initialTargets, onComplete }): JSX.Element` — calls `onComplete(nextSettings: AppSettings, nextTargets: DailyTargets)` with `onboardingCompleted: true`. Exports step control via prop or ref / accepts `step` + `onStepChange` so `App.tsx` hardware Back button can step `3 → 2 → 1` cleanly.
  - `SettingsDialog({ open, onOpenChange, settings, targets, focusApiKey, apiKeyHint, onSaveSettings, onSaveTargets, onReplayOnboarding }): JSX.Element`.

- [ ] **Step 1: Write failing tests in `src/components/OnboardingFlow.test.tsx`**

Mock `PlasmaOrb` with a lightweight test stub (`data-testid="plasma-orb"`). Assert:
- Step 1 renders `ProgressTracker` with 3 steps, renders `OrbHero` (`plasma-orb` present), and shows face de-bloat (`Na:K`) + belly-fat summary.
- Clicking **Continue** moves to Step 2, **unmounts** `plasma-orb` (single-WebGL2 rule), and displays pre-filled `NumberInput` fields (`1600`, `110`, `1800`, `3500`).
- Changing Calories to `1800` and clicking **Continue** reaches Step 3 showing masked Gemini API key `TextField` and model presets (`gemini-3-flash-preview`, `gemini-2.5-flash`).
- Clicking **Skip key for now** invokes `onComplete` with `{ apiKey: "", model: "gemini-3-flash-preview", onboardingCompleted: true }` and updated targets `{ calories: 1800, protein: 110, sodium: 1800, potassium: 3500 }`.
- With `prefers-reduced-motion: reduce`, `OrbHero` renders `orb-fallback` instead of `plasma-orb`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/OnboardingFlow.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `OrbHero.tsx`, `OnboardingFlow.tsx`, and `SettingsDialog.tsx`**

- `OrbHero`: wrap `PlasmaOrb` in a React ErrorBoundary-safe check (fallback to CSS glow if WebGL2 creation throws or returns `null`). Honor `prefers-reduced-motion: reduce` live via `matchMedia`.
- `OnboardingFlow`: controlled `step: 0 | 1 | 2` + `onStepChange` prop; uses affectUI `ProgressTracker` (`autoPlay={false}`), `Button`, `Card`, `NumberInput`, `TextField`, `Badge`, and `motion` `AnimatePresence` horizontal slide/fade transitions.
- `SettingsDialog`: affectUI `Dialog` styled as mobile bottom sheet (`#12141D` surface), masked API key `TextField` with show/hide eye toggle + Save/Clear, model preset pills (`gemini-3-flash-preview`, `gemini-2.5-flash`) + custom model `TextField`, 4 target `NumberInput` fields using `TARGET_BOUNDS`, **Reset Defaults**, and **Replay Onboarding** button.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/OnboardingFlow.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/OrbHero.tsx src/components/OnboardingFlow.tsx src/components/SettingsDialog.tsx src/components/OnboardingFlow.test.tsx
git commit -m "feat: add OrbHero, 3-step onboarding flow, and Settings dialog"
```

---

### Task 6: Scan Tab, Ingredient Editor, Today Tab & Root App Shell

**Files:**
- Create: `src/components/IngredientEditDialog.tsx`
- Create: `src/components/ScanTab.tsx`
- Create: `src/components/TodayTab.tsx`
- Create: `src/App.tsx`
- Test: `src/App.test.tsx`

**Interfaces:**
- Consumes: `OrbHero`, `OnboardingFlow`, `SettingsDialog`, `nutrition.ts`, `storage.ts`, `native.ts`, `image.ts`, `gemini.ts`, affectUI (`ToggleGroup`, `NumberTicker`, `TipsPanel`, `Dialog`, `TextField`, `NumberInput`, `Badge`, `Button`, `Card`, `EmptyState`), beUI (`ExpandableTabs`, `DynamicIsland`, `SwipeableList`, `DonutChart`, `MorphingLightbox`), Libraries.dev (`ThinkingOrb`, `BorderBeam`).
- Produces: complete interactive SculptScan app matching every user flow, threshold, undo toast, timed AI indicator, and hardware back priority stack in the spec.

- [ ] **Step 1: Write failing tests in `src/App.test.tsx`**

Mock `PlasmaOrb`, `ThinkingOrb`, `BorderBeam`, `analyzeMealWithGemini`, and `captureMealPhoto`. Using Vitest fake timers where appropriate, assert:
- Fresh start (`onboardingCompleted: false`) shows `OnboardingFlow`; completing onboarding mounts **Scan** tab with `OrbHero` and bottom `ExpandableTabs` (`Scan`, `Today`).
- Switching to **Today** tab unmounts `PlasmaOrb` (no WebGL canvas off Scan Ready) and shows `EmptyState` CTA that navigates back to **Scan**.
- Tapping **Analyze Meal** with empty `apiKey` opens `SettingsDialog` with the API-key-required hint.
- With an API key saved and a staged photo, starting analysis keeps `ThinkingOrb` **unmounted** at `1500ms`, **mounts** `ThinkingOrb` at `2100ms` (with `BorderBeam` still inactive at `2500ms`), and **activates** `BorderBeam` at `3100ms`.
- Editing an ingredient's grams updates live `NumberTicker`/displayed totals and shows `"Adjusted from original scan"` badge; swiping/deleting an ingredient updates totals and Undo restores it; deleting the last ingredient disables **Log Meal**.
- Logging a meal switches to / populates **Today**, updates sodium progress status colors (`>= 80%` amber, `> 100%` rose) and `Na:K` ratio badge, and deleting a logged meal triggers a 5-second Undo restore banner.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/App.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `IngredientEditDialog.tsx`, `ScanTab.tsx`, `TodayTab.tsx`, and `App.tsx`**

Key details to preserve verbatim from the spec:
- `ScanTab`: Ready (`OrbHero`, **Take Photo**, **Pick Photo**, web `<input type="file">` fallback if camera unavailable/denied) → Staged (`1024px` photo card opening `MorphingLightbox`, discard `×`, `ToggleGroup` `type="multiple"` context pills, `TextField` note, **Analyze Meal**) → Analyzing (`BorderBeam` `active` only after `3000ms` elapsed, retry status text, **Cancel** button aborting `AbortController`) → Results (`mealName` + `confidence` `Badge`, `bloatRisk` card, `bellyFatScore` `1–10` card, `"Adjusted from original scan"` badge when modified, portion slider `0.5–2.0` step `0.1` with ticks `0.5x / 1x / 1.5x / 2x` + `hapticSelection()`, `NumberTicker` macro/electrolyte summary with sodium warning color vs `todaySodium + mealSodium`, `SwipeableList` ingredients where tap opens `IngredientEditDialog` (`1–2500 g` live preview) and swipe-left deletes with 5s Undo banner, `TipsPanel` smart tweaks, sticky **Rescan** + **Log Meal** footer).
- `TodayTab`: formatted local date + `Na:K` ratio `Badge`, `DonutChart` (Protein `4 kcal/g`, Carbs `4 kcal/g`, Fat `9 kcal/g`, neutral empty ring when `0 kcal`), 4 progress bars (Calories, Protein, Sodium Cap amber `>=80%` / rose `>100%`, Potassium Goal), `SwipeableList` reverse-chronological meals (`56×56px` `thumbnailDataUrl`, local `HH:mm`, portion pill if `!== 1`, metrics, bloat dot, `"Adjusted"` indicator, swipe-left delete with 5s Undo toast), `EmptyState` jumping to **Scan**.
- `App.tsx`: loads settings/targets/today logs on mount, runs `configureStatusBar()`, gates on `OnboardingFlow`, renders top `DynamicIsland` (daily remaining kcal/Na summary, analyzing view with `ThinkingOrb` **only after `2000ms`**, logged confirmation, error alert), bottom `ExpandableTabs` (**Scan** / **Today**), Settings button with amber dot when `!settings.apiKey`, and Android Back priority handler (`Onboarding step 3→2→1` → close `Dialog`/`Lightbox` → `Today→Scan` → `Results→Staged` / cancel `Analyzing` / `Staged→Ready` → exit).
- Inspect exact prop shapes of installed beUI `ExpandableTabs`, `DynamicIsland`, `SwipeableList`, `DonutChart`, and `MorphingLightbox` files before wiring them up so TypeScript stays strictly clean.

- [ ] **Step 4: Run test suite and build check**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: all tests PASS, zero TypeScript errors, clean Vite production bundle in `dist/`.

- [ ] **Step 5: Commit**

```bash
git add src/components/IngredientEditDialog.tsx src/components/ScanTab.tsx src/components/TodayTab.tsx src/App.tsx src/App.test.tsx
git commit -m "feat: implement Scan tab, Today tracker, DynamicIsland, and root App shell"
```

---

### Task 7: Android Capacitor Platform Setup, Security Manifest & Debug APK Build

**Files:**
- Create: `capacitor.config.ts`
- Create (generated): `android/` via `npx cap add android`
- Create: `android/local.properties`
- Create: `android/app/src/main/res/xml/data_extraction_rules.xml`
- Modify: `android/app/src/main/AndroidManifest.xml`
- Modify: `android/variables.gradle` (if needed to pin `minSdkVersion = 26`, `compileSdkVersion = 35`, `targetSdkVersion = 35`)

**Interfaces:**
- Consumes: built `dist/` bundle from Task 6.
- Produces: installable debug APK at `android/app/build/outputs/apk/debug/app-debug.apk`.

- [ ] **Step 1: Create `capacitor.config.ts` and add Android platform**

Configure `capacitor.config.ts`:
- `appId: "com.sculptscan.app"`
- `appName: "SculptScan"`
- `webDir: "dist"`
- `android: { adjustMarginsForEdgeToEdge: "force", backgroundColor: "#090A0F" }`
- `plugins: { StatusBar: { style: "DARK", backgroundColor: "#090A0F" } }`

Run: `npx cap add android` (quoting workspace path properly).

- [ ] **Step 2: Configure Android SDK levels, permissions, backup exclusions & `local.properties`**

- Write `android/local.properties` containing `sdk.dir=/Users/kyawsanwai/Library/Android/sdk`.
- Verify/update `android/variables.gradle` to `minSdkVersion = 26`, `compileSdkVersion = 35`, `targetSdkVersion = 35`.
- Create `android/app/src/main/res/xml/data_extraction_rules.xml` excluding all `sharedpref` and app domains from `<cloud-backup>` and `<device-transfer>`.
- Update `android/app/src/main/AndroidManifest.xml`:
  - `android:allowBackup="false"`
  - `android:fullBackupContent="false"`
  - `android:dataExtractionRules="@xml/data_extraction_rules"`
  - `<uses-permission android:name="android.permission.INTERNET" />`
  - `<uses-permission android:name="android.permission.CAMERA" />`
  - `<uses-feature android:name="android.hardware.camera" android:required="false" />`
  - Remove any unnecessary legacy broad storage permissions if present.

- [ ] **Step 3: Sync web assets and build debug APK**

Run (exact quoted path):
```bash
npm test && npx tsc --noEmit && npm run build && npx cap sync android && \
ANDROID_HOME="$HOME/Library/Android/sdk" ANDROID_SDK_ROOT="$HOME/Library/Android/sdk" \
sh -c 'cd android && ./gradlew assembleDebug'
```
*(If Gradle or AAPT2 fails because of the trailing space in `/Users/kyawsanwai/Downloads/Scan App `, stop immediately and report the exact error to the user rather than moving files outside the workspace.)*

- [ ] **Step 4: Verify APK artifact and manifest flags**

Run:
```bash
ls -lh "android/app/build/outputs/apk/debug/app-debug.apk" && \
grep -E 'allowBackup|fullBackupContent|dataExtractionRules|CAMERA' "android/app/src/main/AndroidManifest.xml"
```
Expected: non-empty `app-debug.apk` present; `allowBackup="false"`, `fullBackupContent="false"`, `dataExtractionRules="@xml/data_extraction_rules"`, and optional `CAMERA` feature verified.

- [ ] **Step 5: Commit**

```bash
git add capacitor.config.ts android/
git commit -m "build: add Capacitor Android shell, backup exclusions, and verify debug APK"
```

*(Note: verify `android/local.properties` and `android/app/build/` are gitignored before committing — do not commit machine-local SDK paths or build artifacts.)*
