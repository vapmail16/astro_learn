// Mirrors scrapwalla `jest.setup.js`: mock native-heavy modules at boundaries; avoids TurboModule stubs.
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    expoConfig: {
      extra: {
        apiUrl: 'http://localhost:3000',
      },
    },
  },
}));

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');

  const inset = { top: 0, right: 0, bottom: 0, left: 0 };

  return {
    SafeAreaProvider: ({ children }) => React.createElement(React.Fragment, null, children),
    SafeAreaInsetsContext: React.createContext(inset),
    SafeAreaFrameContext: React.createContext({ x: 0, y: 0, width: 390, height: 844 }),
    useSafeAreaInsets: () => inset,
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
  };
});

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

let mockUuidSeq = 0;
jest.mock('expo-crypto', () => ({
  randomUUID: jest.fn(() => {
    mockUuidSeq += 1;
    const tail = mockUuidSeq.toString(16).padStart(12, '0').slice(0, 12);
    return `00000000-0000-4000-8000-${tail}`;
  }),
}));

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ granted: true, status: 'granted' }),
  launchImageLibraryAsync: jest.fn().mockResolvedValue({ canceled: true, assets: [] }),
  MediaTypeOptions: { Images: 'Images' },
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Silence noisy logs in suites (parity with shloka scrap patterns)
global.console = {
  ...console,
  warn: jest.fn(),
  error: jest.fn(),
};
