import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'accessToken';
const USER_KEY = 'user';

/** SecureStore has no native implementation on web ({}) — persist auth in localStorage. */
const WEB_KEY_PREFIX = 'astro_learn_auth_';

/** Cached after first probe: web stub reports `isAvailableAsync() === false`. */
let useWebFallbackResolved: boolean | null = null;
let useWebFallbackProbe: Promise<boolean> | null = null;

async function resolveUseWebFallback(): Promise<boolean> {
  if (useWebFallbackResolved !== null) {
    return useWebFallbackResolved;
  }

  useWebFallbackProbe ??= SecureStore.isAvailableAsync().then((nativeAvailable) => {
    const useWeb = !nativeAvailable;
    useWebFallbackResolved = useWeb;
    return useWeb;
  });

  return useWebFallbackProbe;
}

function webGet(key: string): string | null {
  try {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
      return null;
    }
    return window.localStorage.getItem(WEB_KEY_PREFIX + key);
  } catch {
    return null;
  }
}

function webSet(key: string, value: string): void {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    window.localStorage.setItem(WEB_KEY_PREFIX + key, value);
  }
}

function webRemove(key: string): void {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      window.localStorage.removeItem(WEB_KEY_PREFIX + key);
    }
  } catch {
    /* ignore quota / privacy mode */
  }
}

export interface StoredUser {
  id: string;
  email: string;
  role: 'admin' | 'learner';
}

/**
 * Store access token securely
 * Per §3.4: Expo Secure Store holds only accessToken; never log tokens
 */
/** @internal Test helper: probe result is cached; reset between Jest cases. */
export function resetAuthStorageProbeForTesting(): void {
  useWebFallbackResolved = null;
  useWebFallbackProbe = null;
}

export async function storeToken(token: string): Promise<void> {
  const useWeb = await resolveUseWebFallback();
  if (useWeb) {
    webSet(TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

/**
 * Retrieve access token
 */
export async function getToken(): Promise<string | null> {
  const useWeb = await resolveUseWebFallback();
  if (useWeb) {
    return webGet(TOKEN_KEY);
  }
  return SecureStore.getItemAsync(TOKEN_KEY);
}

/**
 * Store user info (non-sensitive, but kept with token)
 */
export async function storeUser(user: StoredUser): Promise<void> {
  const useWeb = await resolveUseWebFallback();
  if (useWeb) {
    webSet(USER_KEY, JSON.stringify(user));
    return;
  }
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
}

/**
 * Retrieve user info
 */
export async function getUser(): Promise<StoredUser | null> {
  const useWeb = await resolveUseWebFallback();
  const userJson = useWeb ? webGet(USER_KEY) : await SecureStore.getItemAsync(USER_KEY);
  if (!userJson) return null;
  return JSON.parse(userJson);
}

/**
 * Clear all auth data (logout)
 * Per §3.4: POST /auth/logout returns 204; client clears Secure Store
 */
export async function clearAuth(): Promise<void> {
  const useWeb = await resolveUseWebFallback();
  if (useWeb) {
    webRemove(TOKEN_KEY);
    webRemove(USER_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await SecureStore.deleteItemAsync(USER_KEY);
}

/**
 * Check if user is authenticated
 */
export async function isAuthenticated(): Promise<boolean> {
  const token = await getToken();
  return token !== null;
}
