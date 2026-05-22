# Astro Learn

Monorepo for the Astro Learn backend API and Expo mobile/web app.

## Run Commands

Use these commands from the project root unless noted.

### Backend (API)

```bash
cd backend
npm run dev
```

Runs the backend server in watch mode.

### Mobile Web (Expo Web)

```bash
cd mobile
npm run web
```

Starts the Expo web app (typically on `http://localhost:8081`).

### Mobile Expo (Native + Dev Server)

```bash
cd mobile
npm start
```

Then use Expo options in terminal, or start directly:

```bash
cd mobile
npm run android
# or
npm run ios
```

## Test Results Summary

Latest targeted runs in this environment:

- Backend: `npm run test --workspace=backend -- fixturePracticeExclusion.test.ts practice-revision.integration.test.ts practice-main.integration.test.ts`
  - Result: 3 suites passed, 42 tests passed.
- Backend: `npm run test --workspace=backend -- practice-revision.integration.test.ts topics.integration.test.ts`
  - Result: 2 suites passed, 28 tests passed.
- Mobile: `npm run test --workspace=mobile -- RevisionPracticeScreen.test.tsx client.test.ts AdminTopicsScreen.test.tsx`
  - Result: 3 suites passed, 61 tests passed.

Note: this is a snapshot of recent validation runs, not a full-suite CI report.

## Android Release Quickstart

Release configuration is now in `mobile/app.config.js` and `mobile/eas.json`.

From `mobile/`:

```bash
# one-time setup
npm run eas:login
npm run eas:init
```

After `eas:init`, note your Expo project id and export it for dynamic config:

```bash
export EAS_PROJECT_ID=your-eas-project-uuid
```

Set production API URL before building (must be HTTPS; HTTP is blocked in production profile):

```bash
export EXPO_PUBLIC_API_URL=https://your-production-api.example.com
```

Build Android App Bundle (`.aab`) for Play Store:

```bash
npm run eas:build:android:production
```

Optional internal preview APK:

```bash
npm run eas:build:android:preview
```

Submit to Play Console via EAS (optional):

```bash
npm run eas:submit:android:production
```

## Play Console First Release Checklist (Android)

Use this checklist for your first production submission of `com.astrolearn.app`.

### 1) Build + artifact

- Build production AAB from `mobile/`:
  - `export EAS_PROJECT_ID=...`
  - `export EXPO_PUBLIC_API_URL=https://your-production-api.example.com`
  - `npm run eas:build:android:production`
- Confirm artifact type is **AAB** (Play Store upload format).
- Keep package name stable: `com.astrolearn.app` (cannot be changed after release).

### 2) Play Console app setup

- Create app in Play Console (default language + app name).
- Set app category and contact details.
- Add a valid website or support contact email.

### 3) App content + policy forms

- **Privacy Policy URL**: publish a public URL and add it in Play Console.
- **Data safety form**: declare collected/processed data accurately.
  - This app has auth (email/password) and API-backed user flows, so do not mark as “no data collected” unless legally verified.
- **App access**: if login is required for reviewers, provide working test credentials and clear instructions.
- **Ads declaration**: set “No ads” if app does not show ads.
- **Content rating questionnaire**: complete and submit.
- **Target audience** and **News app** declarations: complete as applicable.

### 4) Store listing assets

- App name, short description, full description.
- At least phone screenshots for the required device categories.
- App icon (512x512) and feature graphic (1024x500).
- Optional promo video URL.

### 5) Testing track before production

- Prefer **Internal testing** first:
  - Create internal test release.
  - Upload AAB.
  - Add tester emails.
  - Verify install, login, practice flow, study notes, and admin content flow.
- Fix issues and upload a new build if needed.

### 6) Production rollout strategy

- Start with a small staged rollout (for example 5-20%).
- Monitor crashes/ANRs and key API paths.
- Increase rollout gradually when stable.

### 7) Release sanity checks (do before pressing “Roll out”)

- Production API URL is HTTPS and reachable from real devices.
- Backend health endpoint responds: `GET /health`.
- No debug/dev-only strings, placeholder endpoints, or test credentials in app config.
- Versioning increments correctly between releases (EAS production `autoIncrement` is enabled).
- Confirm no unnecessary dangerous permissions are present in final manifest.
