# AuraMeal

AuraMeal is a mobile-first Android app (built with React, TypeScript, Tailwind CSS, and Capacitor) for scanning meals from photos and tracking daily calories, protein, sodium, potassium, water intake, and streaks.

## Features

- **Photo meal analysis with multi-provider fallback:** Scans meal photos for itemized ingredients, calories, macros, sodium/potassium, bloat risk, and actionable tweaks. Automatically rotates across Gemini (`gemini-3-flash-preview`, `gemini-3.1-flash-lite-preview`), Groq Qwen 3.8 Vision, and OpenRouter free vision models on quota or rate limits.
- **Interactive meal adjustment:** Edit individual ingredient weights in grams, remove items with undo, and scrub meal portions (`0.5x–2.0x`) with live recalculation.
- **Personalized daily targets:** 4-step onboarding calculates Mifflin-St Jeor BMR/TDEE, calorie/protein targets, sodium cap, potassium goal, and hydration target on-device.
- **Zero-scroll mobile views:**
  - **Scan:** 7-day streak strip with live animated flame, calorie balance ring (tap to toggle left vs. eaten), unified protein/sodium/water rings, and camera/gallery capture.
  - **Today:** Macro calorie split donut, quick water logger, unified 2×2 metric ledger, and logged meals sheet.
  - **History:** 7-day area chart switcher (Calories, Sodium, Na:K ratio, Water) with per-day meal review.
- **Local Android alerts & privacy:** Wake-up (`allowWhileIdle`) water and streak reminders, instant high-sodium hydration notifications, and on-device storage with Android cloud backup disabled (`allowBackup="false"`).

## Stack

- **UI:** React 19, TypeScript 5.8, Tailwind CSS v4, Motion 12, self-hosted Instrument Sans
- **Native Android:** Capacitor 7 (`@capacitor/camera`, `@capacitor/local-notifications`, `@capacitor/preferences`, `@capacitor/haptics`, `@capacitor/status-bar`, `@capacitor/app`)
- **Tooling:** Vite 6, Vitest 3, Testing Library

## Setup

```bash
npm install
npm run dev
```

### API Keys (Bring Your Own Key)

You can paste keys directly inside **Settings** in the app (stored only on-device), or optionally set build-time defaults in a local gitignored `.env.local`:

```env
VITE_DEFAULT_GEMINI_API_KEY=your_gemini_key
VITE_DEFAULT_GROQ_API_KEY=your_groq_key
VITE_DEFAULT_OPENROUTER_API_KEY=your_openrouter_key
```

## Build & Verify

```bash
npm test
npm run typecheck
npm run build
```

### Android APK

Requires Java 21 and the Android SDK (`ANDROID_HOME`):

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

The debug APK outputs to `android/app/build/outputs/apk/debug/app-debug.apk`.
