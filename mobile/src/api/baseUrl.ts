import Constants from 'expo-constants';

/** Bundled from `app.config.js` `extra.apiUrl` (set `EXPO_PUBLIC_API_URL` when starting Expo). */
export function getApiBaseUrl(): string {
  return (Constants.expoConfig?.extra?.apiUrl as string | undefined)?.trim() || 'http://localhost:3000';
}
