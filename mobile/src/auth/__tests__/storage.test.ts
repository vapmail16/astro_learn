import * as SecureStore from 'expo-secure-store';
import {
  resetAuthStorageProbeForTesting,
  storeToken,
  getToken,
  storeUser,
  getUser,
  clearAuth,
  isAuthenticated,
} from '../storage';

jest.mock('expo-secure-store', () => ({
  __esModule: true,
  getItemAsync: jest.fn(() => Promise.resolve(null)),
  setItemAsync: jest.fn(() => Promise.resolve(undefined)),
  deleteItemAsync: jest.fn(() => Promise.resolve(undefined)),
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
}));

describe('Auth Storage', () => {
  beforeEach(() => {
    resetAuthStorageProbeForTesting();
    jest.clearAllMocks();
    (SecureStore.isAvailableAsync as jest.Mock).mockResolvedValue(true);
  });

  describe('when SecureStore native API is unavailable (Expo web stub)', () => {
    let memory: Record<string, string>;

    beforeEach(() => {
      resetAuthStorageProbeForTesting();
      memory = {};
      (SecureStore.isAvailableAsync as jest.Mock).mockResolvedValue(false);

      const ls = {
        getItem: (key: string) => memory[key] ?? null,
        setItem: (key: string, value: string) => {
          memory[key] = value;
        },
        removeItem: (key: string) => {
          delete memory[key];
        },
        clear: () => {
          memory = {};
        },
        key: (i: number) => Object.keys(memory)[i] ?? '',
        get length() {
          return Object.keys(memory).length;
        },
      };
      Object.defineProperty(globalThis, 'window', {
        value: { localStorage: ls },
        configurable: true,
        writable: true,
      });
    });

    afterEach(() => {
      Reflect.deleteProperty(globalThis, 'window');
      resetAuthStorageProbeForTesting();
    });

    it('stores and reads the token without SecureStore get/set', async () => {
      await storeToken('web-token');
      await expect(getToken()).resolves.toBe('web-token');
      expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
      expect(SecureStore.getItemAsync).not.toHaveBeenCalled();
      expect(memory['astro_learn_auth_accessToken']).toBe('web-token');
    });

    it('clears auth keys from localStorage', async () => {
      await storeToken('t');
      await storeUser({ id: '1', email: 'a@b.com', role: 'learner' });
      await clearAuth();
      await expect(getToken()).resolves.toBeNull();
      await expect(getUser()).resolves.toBeNull();
      expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
    });
  });

  describe('storeToken', () => {
    it('should store token securely', async () => {
      const setItemSpy = SecureStore.setItemAsync as jest.Mock;
      await storeToken('test-token');

      expect(setItemSpy).toHaveBeenCalledWith('accessToken', 'test-token');
    });
  });

  describe('getToken', () => {
    it('should retrieve stored token', async () => {
      (SecureStore.getItemAsync as jest.Mock).mockResolvedValue('test-token');

      const token = await getToken();

      expect(token).toBe('test-token');
    });

    it('should return null when no token exists', async () => {
      (SecureStore.getItemAsync as jest.Mock).mockResolvedValue(null);

      const token = await getToken();

      expect(token).toBeNull();
    });
  });

  describe('storeUser', () => {
    it('should store user data', async () => {
      await storeUser({ id: '123', email: 'test@example.com', role: 'learner' });

      expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
        'user',
        JSON.stringify({ id: '123', email: 'test@example.com', role: 'learner' })
      );
    });
  });

  describe('getUser', () => {
    it('should retrieve stored user', async () => {
      (SecureStore.getItemAsync as jest.Mock).mockResolvedValue(
        JSON.stringify({ id: '123', email: 'test@example.com', role: 'learner' })
      );

      const user = await getUser();

      expect(user).toEqual({ id: '123', email: 'test@example.com', role: 'learner' });
    });

    it('should return null when no user exists', async () => {
      (SecureStore.getItemAsync as jest.Mock).mockResolvedValue(null);

      const user = await getUser();

      expect(user).toBeNull();
    });
  });

  describe('clearAuth', () => {
    it('should clear token and user data', async () => {
      await clearAuth();

      expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('accessToken');
      expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('user');
      expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(2);
    });
  });

  describe('isAuthenticated', () => {
    it('should return true when token exists', async () => {
      (SecureStore.getItemAsync as jest.Mock).mockResolvedValue('test-token');

      const authenticated = await isAuthenticated();

      expect(authenticated).toBe(true);
    });

    it('should return false when no token exists', async () => {
      (SecureStore.getItemAsync as jest.Mock).mockResolvedValue(null);

      const authenticated = await isAuthenticated();

      expect(authenticated).toBe(false);
    });
  });
});
