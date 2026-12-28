# SculptScan Android — Design Document

**Date:** 2026-12-28  
**Status:** Approved (updated with Onboarding Screen)  
**Target:** Single-user personal Android APK (`com.sculptscan.app`)

---

## 1. Intent & Why

**SculptScan** is a personal Android AI Food & De-Bloat Scanner built for a single user on their own Android phone. It translates the **SculptScan** web handover specification into an installable native-wrapped Android APK without needing a backend server, user accounts, or cloud hosting.

The app helps reduce **face puffiness** (managing sodium caps and potassium balance via the `Na:K` ratio) and **belly fat** (maintaining a calorie deficit with high protein and high fiber). Users snap or pick a meal photo, optionally add cooking-context tags and notes, receive a structured nutrition and bloat-risk analysis from Gemini Vision, tweak portions or misidentified ingredients before logging, and track their daily totals on-device.

**Workspace & Local Environment:**
- Workspace path: `/Users/kyawsanwai/Downloads/Scan App ` (currently empty; **note trailing space in folder name**).
- Pre-installed toolchain: Java 21.0.9 LTS, Android SDK at `~/Library/Android/sdk` (`platforms/android-35`, `build-tools/34.0.0` & `35.0.0`, `platform-tools`/`adb`), Node/npm/npx.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals (v1)
- Capture meal photos via native Android rear camera or gallery picker (with browser file-input fallback for local web preview).
- Provide quick meal-context modifier pills (`Homemade`, `Restaurant`, `With Broth/Sauce`, `Fried`, `Low Salt`) plus an optional free-text note to improve sodium and hidden-oil estimation.
- Run Gemini Vision structured JSON analysis returning:
  - `mealName` and `confidence` (`High` | `Medium` | `Low`)
  - `items[]`: ingredient-level `name`, `grams`, `calories`, `protein`, `carbs`, `fat`, `fiber`, `sodium`, `potassium`
  - `totals`: aggregated macros and electrolytes
  - `bloatRisk`: `{ level: "Low" | "Moderate" | "High", reason: string }`
  - `bellyFatScore`: `{ score: 1–10, reason: string }` where `10` = optimal lean, high-protein, high-fiber deficit meal and `1` = calorie-dense/refined worst fit
  - `smartTweaks[]`: 2–3 actionable, meal-specific diet adjustments
- Support interactive pre-log adjustments:
  - Portion multiplier slider (`0.5x–2.0x`, step `0.1x`, default `1.0x`)
  - Tap any ingredient to edit its base gram weight (proportionally rescaling its macros/electrolytes from immutable base values)
  - Swipe-to-delete misidentified ingredients (with quick Undo and live total recalculation)
- Provide a persistent Daily Tracker (**Today** tab) with customizable targets:
  - Calories: `1600 kcal`
  - Protein: `110 g`
  - Sodium Cap: `1800 mg` (visual warning turns amber at `>= 80%`, rose at `> 100%`)
  - Potassium Goal: `3500 mg`
  - Macro calorie split donut chart, `Na:K` ratio pill, and swipe-to-delete logged meals with lightweight thumbnails and full-screen photo lightbox.
- Provide a private on-device **Settings** sheet to enter/update/clear the user's personal Gemini API key, select or customize the Gemini model (`gemini-3-flash-preview` default, `gemini-2.5-flash` quick preset, or custom string), and edit daily targets.
- Build the interface using real free-tier components installed directly from all four user-requested ecosystems: **affectUI**, **beUI**, **Libraries.dev**, and **HorizonX Drops**.
- Compile locally into an installable Android debug APK (`android/app/build/outputs/apk/debug/app-debug.apk`).

### Non-Goals (v1)
- No backend proxy server, authentication, user accounts, or cloud sync.
- No 7-day history/trends tab in v1 (logs remain stored under per-day `sculptscan_logs_YYYY-MM-DD` keys in local device timezone so history can be added later without data migration).
- No 3-day AI de-bloat meal plan generator tab in v1.
- No paid `affectUI Pro` or paid `HorizonX` subscription items.
- No barcode scanner, offline nutrition database, or multi-language i18n.

### Anti-Goals
- Never hardcode, bundle, log, or commit the user's Gemini API key into source code or APK artifacts.
- Never mount multiple WebGL canvases concurrently (risk of Android WebView GPU stalls or context loss).
- Never lose logged meals due to WebView `localStorage` eviction or oversized unresized image strings.
- Never ship layouts clipped by the Android status bar, display cutout, or gesture navigation bar, or broken Android 13–15 camera/photo permissions.

---

## 3. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
|----------|---------|------------|----------|
| **React 19 + Vite + TypeScript + Tailwind CSS v4 + Capacitor → Android APK** | Web UI built with real components from all four requested registries, wrapped in Capacitor 7 for native Android camera, gallery, haptics, status bar, hardware back button, and `SharedPreferences` storage; compiled locally with Java 21 + Android SDK 35. | Runs inside Android System WebView (~10–15 MB APK); mitigated by enforcing max 1 active WebGL canvas, capping DPR at `2`, and honoring `prefers-reduced-motion`. | **Chosen** (only path that supports all four libraries) |
| **React Native / Expo** | Native UI shell with JS bridge. | Only covers a narrow slice of `beUI Native`; cannot run `affectUI`, `Libraries.dev`, or `HorizonX Drops` (WebGL2). | **Rejected** |
| **Native Kotlin + Jetpack Compose** | Pure native Android UI and smallest binary. | Cannot install or render any of the four React/shadcn/WebGL component libraries directly. | **Rejected** |

---

## 4. Architecture, Visual System & 4-Library Component Mapping

### Tech Stack
- **Web App:** Vite + React 19 + TypeScript + Tailwind CSS v4 (`@tailwindcss/vite`)
- **Component Registries (`components.json`):**
  - `@affectui`: `https://www.affectui.com/r/{name}.json`
  - `@beui`: `https://beui.dev/r/{name}.json`
  - HorizonX Drops direct URL: `https://horizonx.so/r/plasma-orb.json`
  - Libraries.dev via npm: `thinking-orbs`, `border-beam`
- **Native Shell (Capacitor 7):**
  - `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`
  - `@capacitor/camera` (rear camera + gallery picker)
  - `@capacitor/preferences` (Android `SharedPreferences` persistence)
  - `@capacitor/haptics` (tactile feedback on slider ticks, log, delete)
  - `@capacitor/status-bar` (dark edge-to-edge bar styling)
  - `@capacitor/app` (Android hardware back button handling)
- **Typography:** `@fontsource/inter` bundled locally (works completely offline on-device; no runtime Google Fonts dependency).

### Android Configuration
- **App ID:** `com.sculptscan.app`
- **App Name:** `SculptScan`
- **SDK Levels:** `minSdkVersion 26`, `compileSdkVersion 35`, `targetSdkVersion 35`
- **Permissions:** `INTERNET`, optional `CAMERA` (`android:required="false"` so camera-less emulators/devices can still install and use gallery picker). Photo picking uses Capacitor Camera / Android photo picker permissions appropriate for API 26–35.
- **Android Manifest & Backup Policy *(our call)*:** `android:allowBackup="false"`, `android:fullBackupContent="false"`, and API 31+ `dataExtractionRules` excluding cloud backup/device transfer so the user's on-device Gemini API key is never uploaded to Google Drive Auto Backup or ADB backup.
- **Window & Edge-to-Edge Safe Areas *(our call)*:** Use Capacitor 7's built-in `android.adjustMarginsForEdgeToEdge: "force"` in `capacitor.config.ts` (avoids the deprecated API 35 opt-out and avoids extra community plugins) paired with `#090A0F` dark bar styling / light icons and CSS `env(safe-area-inset-*)` padding for web/non-Android previews. Verify top/bottom bar clearance visually on Android API 35.

### Visual System *(our call — dark obsidian biometric UI)*
- **Canvas:** `#090A0F`
- **Surface Cards:** `#12141D` with `rgba(255, 255, 255, 0.08)` borders
- **Typography:** `Inter`, `tabular-nums` for all nutritional values, gram counts, ratios, and percentages
- **Semantic Accents:**
  - Emerald `#34D399`: low bloat risk, on-target macros, potassium goal progress, favorable `Na:K` (`< 0.6`)
  - Amber `#F59E0B`: moderate bloat risk, sodium `80%–100%` of cap, mid `Na:K` (`0.6–1.0`)
  - Rose `#F43F5E`: high bloat risk, sodium `> 100%` of cap, high `Na:K` (`> 1.0`), destructive actions
  - Cyan / Indigo `#38BDF8` / `#818CF8`: AI vision states and accents
- **Token Harmonization:** Import/adapt `beUI` theme tokens (`https://beui.dev/theme.css`) and `affectUI` CSS variables in `src/index.css` so both libraries share the dark obsidian palette seamlessly.

### Exact Free-Tier Component Mapping

| Source Library | Component / Package | Where & How It's Used |
|---|---|---|
| **HorizonX Drops** (free) | `plasma-orb` (`https://horizonx.so/r/plasma-orb.json`) | Hero orb (`160x160px`) on the **Scan Ready** state (`idle` / `listening` / `thinking` / `error`). **Sole WebGL2 canvas in the app** — unmounted on Staged/Results/Today views. Falls back to a subtle CSS radial glow when WebGL2 is unavailable or `prefers-reduced-motion: reduce`. |
| **Libraries.dev** (MIT npm) | `thinking-orbs` (`ThinkingOrb`) | Mounted inside the top `DynamicIsland` analyzing state **only after 2 seconds** of an active Gemini request (follows Libraries.dev placement rules). |
| **Libraries.dev** (MIT npm) | `border-beam` (`BorderBeam`) | Wraps the staged meal photo card **only after 3 seconds** of an active Gemini request. Kept on a separate element from `ThinkingOrb` (never two effects on the same or neighboring element). |
| **affectUI** (free MIT) | `progress-tracker` | 3-step onboarding checklist/progress header (`autoPlay={false}`) guiding first-run setup. |
| **affectUI** (free MIT) | `toggle-group` | Multi-select context modifier pills (`Homemade`, `Restaurant`, `With Broth/Sauce`, `Fried`, `Low Salt`). |
| **affectUI** (free MIT) | `number-ticker` | Rolling odometer digits for Calories, Protein, Carbs, Fat, Fiber, Sodium, and Potassium. |
| **affectUI** (free MIT) | `tips-panel` | Interactive checkable list of Gemini's `smartTweaks[]`. |
| **affectUI** (free MIT) | `dialog` | Mobile bottom-sheet modal for **Settings** (API key, model, targets) and **Edit Ingredient Grams**. |
| **affectUI** (free MIT) | `text-field`, `number-input`, `badge`, `button`, `card`, `empty-state` | Optional meal note input, numeric inputs in Settings/Ingredient editor, confidence/risk badges, actions, cards, and empty-day view. |
| **beUI** (free MIT) | `expandable-tabs` | Bottom navigation bar (**Scan** / **Today**) with expanding active label pill. |
| **beUI** (free MIT) | `dynamic-island` | Top status pill morphing between daily remaining kcal/sodium summary, analyzing status (`ThinkingOrb` after 2s), logged confirmation, and API error alert. |
| **beUI** (free MIT) | `swipeable-list` | Swipe-to-delete ingredients on **Results** (with Undo banner) and swipe-to-delete logged meals on **Today**. |
| **beUI** (free MIT) | `donut-chart` | Daily macro calorie split (Protein / Carbs / Fat) with center total kcal readout on **Today**. |
| **beUI** (free MIT) | `morphing-lightbox` (`image-viewer`) | Full-screen photo preview when tapping the staged/analyzed meal photo (`1024px` in-memory preview) on the **Scan** tab. *(Today's `160px` thumbnails stay compact row images and are not upscaled blurry full-screen.)* |

> **Why `img-fx` is intentionally omitted *(our call)*:** Libraries.dev's `img-fx` docs explicitly reserve it for AI image-generation reveals rather than user-captured camera photos, and skipping it ensures `PlasmaOrb` remains the sole WebGL2 canvas in the app.

---

## 5. User Flows, Screens & Edge Cases

### Onboarding Screen (First-Run Flow)
- Shown automatically on first launch when `onboardingCompleted !== true` in `sculptscan_settings`. Can be replayed anytime via **"Replay Onboarding"** in **Settings**.
- Uses `affectUI` `ProgressTracker` (`autoPlay={false}`) across 3 concise steps with smooth Motion transitions:
  1. **Welcome & De-Bloat Mission:** Renders `OrbHero` (`HorizonX` `PlasmaOrb`, `state="idle"`, unmounted as soon as the user leaves Step 1 so the max-1 WebGL2 canvas rule holds) with a brief value summary covering face de-bloat (`Na:K` ratio / sodium cap) and belly-fat calorie-deficit tracking.
  2. **Your Daily Targets:** Pre-filled `affectUI` `NumberInput` controls for Calories (`1600 kcal`), Protein (`110 g`), Sodium Cap (`1800 mg`), and Potassium Goal (`3500 mg`).
  3. **Connect Gemini API:** Masked `affectUI` `TextField` for the user's personal Gemini API key (stored privately on-device only) + model selector (`gemini-3-flash-preview` default, `gemini-2.5-flash` preset), with primary **"Start Scanning"** button and secondary **"Skip key for now"** button. Both mark `onboardingCompleted: true` and enter the **Scan** tab (if skipped, Settings displays an amber indicator dot and tapping **Analyze Meal** opens Settings).

- **Guided Spotlight Tour (`react-joyride` v3.2.0):** Immediately after completing the 3-step setup onboarding (when `tourCompleted !== true`), a dark-obsidian themed 4-step spotlight tour highlights the Scan Orb (`[data-tour="orb-scan"]`), top `DynamicIsland` (`[data-tour="dynamic-island"]`), bottom navigation tabs (`[data-tour="nav-tabs"]`), and Settings button (`[data-tour="settings-btn"]`). Persists `tourCompleted: true` on finish/skip, dismisses cleanly on Android hardware Back, and is replayable anytime via **"Replay Guided Tour"** in Settings.

### Post-Onboarding (No API Key Configured)
- App opens cleanly on the **Scan** tab.
- The **Settings** trigger displays an amber indicator dot while no API key is saved.
- Tapping **Analyze Meal** without a saved key opens the **Settings** `Dialog` focused on the API key field with a clear one-line hint explaining that a personal Gemini API key is required.

### Scan Tab States
1. **Ready:**
   - Centered `PlasmaOrb` (`state="idle"`, `160x160px`, CSS fallback for reduced motion or missing WebGL2).
   - Two primary actions: **Take Photo** (rear camera) and **Pick Photo** (gallery).
   - Permission denial shows a calm inline message with a fallback option to pick from gallery (or retry).
2. **Staged:**
   - Compressed meal photo card (`1024px` preview): tap opens `morphing-lightbox`; close button discards photo and returns to Ready.
   - `ToggleGroup` multi-select context pills: `Homemade`, `Restaurant`, `With Broth/Sauce`, `Fried`, `Low Salt`.
   - `TextField` optional free-text note (e.g., *"only ate half the rice, extra soy sauce"*).
   - Primary **Analyze Meal** button.
3. **Analyzing:**
   - Meal photo card remains visible with `BorderBeam` activating after **3 seconds** in flight.
   - Top `DynamicIsland` morphs to analyzing status, mounting `ThinkingOrb` after **2 seconds** in flight.
   - Displays retry attempt status (`Retrying 1/3…`) if retrying on `429` or `5xx`.
   - **Cancel** button aborts the active `AbortController` immediately and returns cleanly to Staged.
4. **Results:**
   - Meal name + `confidence` badge (`High` / `Medium` / `Low`).
   - **Bloat Risk** card (`Low` emerald / `Moderate` amber / `High` rose + explanation).
   - **Belly-Fat Score** card (`1–10` badge + color + explanation; `10` = best, `1` = worst).
   - **Post-edit AI badge *(our call)*:** After the user changes the portion multiplier, edits any ingredient's grams, or deletes an ingredient, numeric totals and daily sodium warning colors recalculate live, while `bloatRisk`, `bellyFatScore`, and `smartTweaks` stay at Gemini's baseline values accompanied by a subtle `"Adjusted from original scan"` badge (no fabricated client-side scores or extra API calls).
   - **Portion Multiplier** slider (`0.5x–2.0x`, step `0.1x`, default `1.0x`, ticks at `0.5x`, `1x`, `1.5x`, `2x`, haptic selection feedback on native Android).
   - **Macro & Electrolyte Summary** using `NumberTicker`: Calories, Protein, Carbs, Fat, Fiber, Sodium (color-coded amber/rose based on `loggedTodaySodium + mealSodium` vs daily sodium cap), and Potassium.
   - **Editable Ingredients (`SwipeableList`):**
     - Tap any ingredient row → opens **Edit Ingredient Grams** `Dialog` (`NumberInput`, clamped `1–2500 g`, live scaled macro preview).
     - Swipe left → removes ingredient immediately and shows a quick **Undo** banner.
     - Removing the last ingredient disables **Log Meal** and displays an inline Undo / Rescan prompt.
   - **Smart Tweaks (`TipsPanel`):** 2–3 checkable, meal-specific suggestions returned by Gemini.
   - Sticky bottom footer: **Rescan** (discards current analysis and returns to Ready) and **Log Meal** (saves meal to today's log, triggers success haptic, updates `DynamicIsland` confirmation, and offers/transitions cleanly to **Today**).

### Today Tab
- Header with formatted local date (e.g., `Mon, Dec 28`) and **`Na:K` ratio pill** (`sodium / potassium`):
  - Emerald when `< 0.6`
  - Amber when `0.6–1.0`
  - Rose when `> 1.0`
  - Neutral `—` when total potassium is `0`
- **Daily Progress Card:**
  - `DonutChart` showing calorie split from Protein (`4 kcal/g`), Carbs (`4 kcal/g`), and Fat (`9 kcal/g`) with center total kcal readout (renders a neutral empty ring when `0 kcal` is logged).
  - Four labeled progress bars with `tabular-nums`:
    - Calories (`kcal` vs target)
    - Protein (`g` vs target)
    - Sodium Cap (`mg` vs cap — amber at `>= 80%`, rose at `> 100%`)
    - Potassium Goal (`mg` vs goal)
- **Logged Meals (`SwipeableList`, delete-only in v1 *(our call)*):**
  - Reverse-chronological meal cards displaying `160px` compact thumbnail (`56×56px` rounded image; no blurry full-screen zoom), meal name, local timestamp (`HH:mm`), portion pill (shown when `portion !== 1.0`), summary metrics (`kcal`, `P`, `Na`, `K`), and bloat-risk indicator dot (with `"Adjusted"` indicator if modified before logging).
  - Swipe left to delete a logged meal with light haptic feedback and a **5-second Undo toast** to restore it accidentally. No post-log editing screen in v1.
- **Empty State:** Uses affectUI `EmptyState` with a CTA button that switches to the **Scan** tab.

### Settings Dialog (`affectUI Dialog`)
- **Gemini API Key:** Masked input with show/hide toggle, **Save**, and **Clear** actions (stored privately in device storage).
- **Model Selector:** Default `gemini-3-flash-preview`, quick preset pill `gemini-2.5-flash`, plus editable custom model text field so future model updates never require rebuilding the APK.
- **Daily Targets (`NumberInput` with validation bounds):**
  - Calories (`500–8000 kcal`, default `1600`)
  - Protein (`20–400 g`, default `110`)
  - Sodium Cap (`500–6000 mg`, default `1800`)
  - Potassium Goal (`500–10000 mg`, default `3500`)
  - **Reset Defaults** button and **Replay Onboarding** button (re-opens the 3-step onboarding flow without wiping saved logs).

### Android Hardware Back Button
Handled via `@capacitor/app` in strict priority order:
1. If inside **Onboarding**: Step 3 → Step 2 → Step 1; exits app from Step 1.
2. If **Guided Tour** (`react-joyride`) is active: close/complete the tour.
3. Close open `Dialog` (Settings / Edit Ingredient) or `morphing-lightbox`.
4. Switch from **Today** tab back to **Scan** tab.
5. Step back from **Results** to **Staged** (or from **Staged** clear photo to **Ready**; if **Analyzing**, cancel request and return to **Staged**).
6. Exit app only from root **Scan Ready** state.

---

## 6. Nutrition Math Contract (Source of Truth)

Every parsed `IngredientItem` stores immutable base values as returned by Gemini:
- `baseGrams`, `baseCalories`, `baseProtein`, `baseCarbs`, `baseFat`, `baseFiber`, `baseSodium`, `basePotassium`
- Current mutable `grams` (initialized to `baseGrams`).

Rules:
- **Editing ingredient grams** (clamped `1–2500`):
  - If `baseGrams > 0`, scale every macro/electrolyte from the immutable base values by `grams / baseGrams` so repeated edits never accumulate rounding drift.
  - If `baseGrams <= 0`, keep original base macros unchanged and update only `grams`.
- **Computing meal totals:**
  - Always computed dynamically as `sum(remainingItems)` multiplied by `portionMultiplier`.
  - Fall back to `rawTotals * portionMultiplier` only if Gemini returned an empty `items[]` array.
- **Display rounding:** Round kcal, sodium, and potassium to integers; protein, carbs, fat, and fiber to 1 decimal place (or integer when `.0`). Keep unrounded floating-point precision internally before display and before summing daily totals.

---

## 7. Image Pipeline, Gemini API & Persistence

### Image Processing (`src/lib/image.ts`)
Uses an offscreen `<canvas>` to process any camera/gallery URI or file into two JPEG assets:
- **Analysis payload (in-memory only, never persisted):** max side `1024px`, `image/jpeg`, quality `0.85`. Strip the `data:image/jpeg;base64,` prefix when sending in Gemini `inlineData`.
- **Stored thumbnail (persisted in meal log):** max side `160px`, `image/jpeg`, quality `0.70`, kept as a data URL for crisp compact list thumbnails in **Today** (no extra `@capacitor/filesystem` dependency in v1). Full-screen `morphing-lightbox` previews use the `1024px` in-memory photo during Scan/Results.

### Gemini API (`src/lib/gemini.ts`)
- **Endpoint:** `POST https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`
- **Authentication Header:** `x-goog-api-key: ${apiKey}` (passed as a header rather than URL query parameter).
- **Generation Config:**
  - `responseMimeType: "application/json"`
  - `temperature: 0.2`
  - Strict `responseSchema` defining `mealName`, `confidence` enum, `items[]`, `totals`, `bloatRisk` (`level` enum + `reason`), `bellyFatScore` (`score` integer + `reason`), and `smartTweaks[]`.
- **Prompt Guidance:** Explicitly instructs Gemini that `bellyFatScore` runs `1` (worst: calorie-dense, refined carbs, high oil/sugar) to `10` (best: lean, high-protein, high-fiber deficit meal), asks for realistic sodium/potassium estimates incorporating sauces/broth/cooking method, and passes all selected context pills plus the user's free-text note.
- **Resilience (`fetchWithRetry`):**
  - 30-second timeout per attempt using `AbortController` composed with the user Cancel signal *(verify live `gemini-3-flash-preview` latency/thinking overhead once an API key is available; increase to `45s` or configure `thinkingConfig` if needed)*.
  - Up to **3 retries** with exponential backoff (`1s`, `2s`, `4s` + jitter) **only** on HTTP `429`, HTTP `5xx`, or transient network/timeout failures.
  - Fail fast with clear user-facing messages on `400` / `401` / `403` (invalid or unauthorized API key), `404` (unknown model name), or `AbortError` (cancelled by user).
- **Runtime Validation:** Sanitizes and validates the parsed JSON response before displaying: clamps all numeric macro/electrolyte fields to `>= 0` (replacing `NaN`/`Infinity` with `0`), clamps `bellyFatScore.score` to integer `1..10`, normalizes enums with safe defaults, and rejects structurally malformed responses with a clean retryable error.

### Persistence (`src/lib/storage.ts`)
- **Adapter:** `@capacitor/preferences` on native Android (backed by `SharedPreferences`, safe from WebView `localStorage` eviction), with transparent fallback to `localStorage` in web preview.
- **Keys:**
  - `sculptscan_logs_YYYY-MM-DD` (keyed by **local device calendar date**, never UTC)
  - `sculptscan_targets`
  - `sculptscan_settings` (holds `{ apiKey: string, model: string, onboardingCompleted: boolean, tourCompleted: boolean }`)
- **Safety:** Every read parses JSON inside `try/catch` and validates shape, falling back cleanly to defaults if data is corrupted or missing. Note that Android loads `SharedPreferences` XML on app start; keeping persisted images to `160px` JPEG thumbnails (~3–6 KB each) avoids bloat for typical multi-month use (upgrade to `@capacitor/filesystem` only if multi-year history or full-res saved photos are requested later).

---

## 8. Constraints, Known Pitfalls & What's Left to the Builder

### Constraints & Pitfalls
1. **Trailing space in workspace path (`/Users/kyawsanwai/Downloads/Scan App `):** Every shell command must quote paths carefully. Verify `./gradlew assembleDebug` succeeds under this path; if Gradle or AAPT2 rejects the trailing space, report it immediately rather than silently moving project files outside the workspace.
2. **Registry CLI compatibility & fallback policy *(our call)*:** Verify each item installed from `@affectui`, `@beui`, and `https://horizonx.so/r/plasma-orb.json` works cleanly under Vite + React 19 + Tailwind CSS v4 (strip harmless `"use client"` directives, fix `@/` aliases, replace any Next.js-only imports). If a specific named component fails compatibility or fights Android touch scrolling (e.g., `swipeable-list` vs vertical scroll), substitute the closest free component from the **same** library so all four ecosystems stay genuinely used; only stop and report if an entire library cannot run cleanly in Capacitor WebView.
3. **Single WebGL2 canvas rule:** Confirm `PlasmaOrb` unmounts when leaving **Scan Ready**, and verify CSS fallback renders cleanly when `prefers-reduced-motion: reduce` or WebGL2 is unavailable.
4. **Java/SDK paths on macOS:** Note `ANDROID_HOME` and `ANDROID_SDK_ROOT` are currently unset in the shell; configure `android/local.properties` (`sdk.dir=/Users/kyawsanwai/Library/Android/sdk`) or export `ANDROID_HOME` during Gradle builds.

### Left to the Builder
- Exact file/folder organization under `src/`.
- Fine-tuned Tailwind spacing, micro-animations, and responsive layout polish across narrow Android viewports (`360px–430px` wide).
- Targeted unit tests with Vitest covering nutrition scaling/totals math (no rounding drift, zero-`baseGrams` edge case, empty-items fallback), Gemini validator & `fetchWithRetry` status/backoff/abort behavior, local date key formatting, sodium threshold classification, and `Na:K` ratio color states.
- Final verification: TypeScript check, production web build (`npm run build`), `npx cap sync android`, and Gradle debug APK build (`./gradlew assembleDebug`).

---

## 9. Decisions Made by Us (Please Check)

- **Dark obsidian biometric UI** with locally bundled `@fontsource/inter` so the app looks crisp and works offline.
- **`bellyFatScore` direction:** `10` = best for belly-fat loss, `1` = worst.
- **Native storage:** `@capacitor/preferences` (`SharedPreferences`) instead of raw `localStorage` so Android never wipes logged meals.
- **Single WebGL2 canvas:** `PlasmaOrb` is the sole WebGL2 canvas (`img-fx` omitted since it's meant for AI image-generation reveals, not captured photos); `ThinkingOrb` (>2s) and `BorderBeam` (>3s) handle analysis waits per Libraries.dev placement rules.
- **Configurable model:** Defaults to `gemini-3-flash-preview` with a `gemini-2.5-flash` quick preset and custom model text field in Settings so future model deprecations never break the APK.
- **Post-edit AI ratings:** After changing portion size or editing/deleting ingredients, numeric totals and sodium cap colors update live, while `bloatRisk`, `bellyFatScore`, and `smartTweaks` stay at Gemini's baseline with an `"Adjusted from original scan"` badge (no fabricated local scores or extra API calls).
- **Backup disabled for key safety:** `android:allowBackup="false"` (plus API 31+ `dataExtractionRules` exclusion) keeps the on-device Gemini API key out of Google Drive Auto Backup and ADB backups; no extra Keystore plugin in v1.
- **Compact `160px` persisted thumbnails & delete-only Today log:** Today keeps `160px` thumbnails as compact `56×56px` images (no blurry full-screen zoom; full `1024px` lightbox runs during Scan/Results), with delete-only meals plus a **5-second Undo toast** (no post-log editing screen in v1).
- **Android 15 edge-to-edge:** Uses Capacitor 7's built-in `android.adjustMarginsForEdgeToEdge: "force"` instead of deprecated opt-outs or extra community plugins.
- **Registry fallback policy:** Fix minor Vite/Next shims automatically; if an individual component breaks or fights touch scrolling, substitute another free item from the **same** library (only pause if an entire library is incompatible).
