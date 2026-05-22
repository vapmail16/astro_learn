# Astro Learn Mobile - Deployment Guide

## Prerequisites

- Node.js 18+ and npm
- Expo CLI via local tooling (`npx expo ...` / `npm run ...`)
- For Android: Android Studio with Android SDK
- For iOS: macOS with Xcode (for iOS builds)

## Environment Configuration

### 1. Create environment file

```bash
cp .env.example .env
```

### 2. Configure API URL

Edit `.env` and set the API URL based on your environment:

**Local Development (Simulator/Emulator):**
```
EXPO_PUBLIC_API_URL=http://localhost:3000
```

**Physical Device (Same Network):**
```
EXPO_PUBLIC_API_URL=http://YOUR_LOCAL_IP:3000
```

Find your local IP:
- macOS/Linux: `ifconfig | grep "inet " | grep -v 127.0.0.1`
- Windows: `ipconfig`

**Staging/Production:**
```
EXPO_PUBLIC_API_URL=https://your-api-domain.com
```

## Development

### Install Dependencies

```bash
npm install
```

### Start Development Server

```bash
npm start
```

This opens Expo Dev Tools. You can then:
- Press `i` for iOS simulator
- Press `a` for Android emulator
- Scan QR code with Expo Go app on physical device

### Run Tests

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Type check
npm run typecheck

# Lint
npm run lint
```

## Android Deployment

### 1. Build for Android

#### Development Build (for testing)

```bash
# Build APK
npx eas build --platform android --profile development

# Or build locally
npx eas build --platform android --profile development --local
```

#### Production Build

```bash
# Build AAB for Google Play Store
npx eas build --platform android --profile production
```

### 2. Configure EAS Build

`eas.json` is already committed in `mobile/` with `development`, `preview`, and `production` profiles.
Use those profiles directly.

### 3. Test on Android Device

#### Option A: Via Expo Go (Development)
1. Install Expo Go from Google Play Store
2. Start dev server: `npm start`
3. Scan QR code with Expo Go app

#### Option B: Development Build
1. Build APK: `npx eas build --platform android --profile development`
2. Download APK from EAS or transfer to device
3. Install APK on device
4. Ensure device and backend are on same network

#### Option C: Android Emulator
1. Open Android Studio
2. Start AVD (Android Virtual Device)
3. Run `npm start` then press `a`

### 4. Deploy to Google Play Store

1. Build production AAB:
   ```bash
   npx eas build --platform android --profile production
   ```

2. Download the `.aab` file

3. Upload to Google Play Console:
   - Go to https://play.google.com/console
   - Create new app or select existing
   - Go to Release → Production → Create new release
   - Upload `.aab` file
   - Fill in release notes
   - Review and roll out

## iOS Deployment

### 1. Build for iOS

```bash
# Development build
npx eas build --platform ios --profile development

# Production build for App Store
npx eas build --platform ios --profile production
```

### 2. Test on iOS Simulator

```bash
npm start
# Press 'i' to open iOS simulator
```

### 3. Deploy to App Store

1. Build production IPA:
   ```bash
   npx eas build --platform ios --profile production
   ```

2. Upload to App Store Connect:
   - Use Transporter app or EAS Submit
   - Or submit via EAS: `npx eas submit --platform ios`

3. Configure app in App Store Connect:
   - Add screenshots, description, keywords
   - Set pricing and availability
   - Submit for review

## Environment-Specific Builds

### Development
```bash
EXPO_PUBLIC_API_URL=http://localhost:3000 npm start
```

### Staging
```bash
EXPO_PUBLIC_API_URL=https://staging-api.astrolearn.com npx eas build --platform android --profile preview
```

### Production
```bash
EXPO_PUBLIC_API_URL=https://api.astrolearn.com npx eas build --platform android --profile production
```

## Troubleshooting

### Android Emulator Can't Reach localhost

Use `10.0.2.2` instead of `localhost`:
```
EXPO_PUBLIC_API_URL=http://10.0.2.2:3000
```

### Physical Device Can't Reach Backend

1. Ensure device and computer are on same WiFi network
2. Find computer's local IP address
3. Use that IP in `EXPO_PUBLIC_API_URL`
4. Ensure backend accepts connections from local network (not just localhost)

### Build Failures

Check:
1. All dependencies are installed: `npm install`
2. No TypeScript errors: `npm run typecheck`
3. No lint errors: `npm run lint`
4. Tests pass: `npm test`

### Network Request Failed

1. Check API URL is correct in `.env`
2. Verify backend is running: `curl http://YOUR_API_URL/health`
3. Check network connectivity
4. Verify CORS settings on backend allow mobile app origin

## Continuous Integration

### GitHub Actions Example

```yaml
name: Mobile CI

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm install
      - run: npm run typecheck
      - run: npm run lint
      - run: npm test
      - run: npm run test:coverage
```

## Performance Optimization

### Bundle Size
- Use `npx expo-doctor` to check for common issues
- Analyze bundle: `npx expo export --dump-sourcemap`

### Runtime Performance
- Enable Hermes engine (default in Expo SDK 50+)
- Use React Native DevTools for profiling
- Monitor memory usage with Expo dev tools

## Security

### API Keys
- Never commit `.env` file
- Use environment variables for sensitive data
- Rotate keys regularly

### Network Security
- Always use HTTPS in production
- Implement certificate pinning for sensitive apps
- Validate SSL certificates

## Monitoring

### Crash Reporting
- Integrate Sentry: `npx expo install @sentry/react-native`
- Add to `app.config.js`:
  ```javascript
  extra: {
    sentryDsn: process.env.SENTRY_DSN
  }
  ```

### Analytics
- Integrate analytics SDK of choice (e.g., Segment, Amplitude)
- Track key user flows (login, practice sessions, cycle completion)

## Rollback Strategy

### If production build has critical bug:

1. **Immediate**: Halt rollout in Play Console/App Store Connect
2. **Quick Fix**: Make fix, test, rebuild, resubmit
3. **Rollback**: If needed, promote previous working version

### Over-the-Air Updates

Use Expo Updates for non-native changes:
```bash
npx eas update --branch production --message "Fix critical bug"
```

## Support

For issues:
1. Check this guide
2. Review Expo documentation: https://docs.expo.dev
3. Check React Native docs: https://reactnative.dev
4. File issue in project repository
