const path = require('path');
const expoPreset = require('jest-expo/jest-preset');

const reactNativeDir = path.dirname(
  require.resolve('react-native/package.json', { paths: [__dirname] })
);
const reactDir = path.dirname(require.resolve('react/package.json', { paths: [__dirname] }));
const reactTestRendererDir = path.dirname(
  require.resolve('react-test-renderer/package.json', { paths: [__dirname] })
);
const schedulerDir = path.dirname(
  require.resolve('scheduler/package.json', { paths: [__dirname] })
);

// Like scrapwalla (roots, boundary mocks, `node --no-experimental-webstorage`), but DO NOT use
// `testEnvironment: 'node'` — that skips RN/Jest mocks and breaks NativeModules (`__fbBatchedBridgeConfig`).
// Like shloka_sadhana: prepend winter polyfills so setup runs before expo/src/winter.
//
// Force one `react-native` tree: hoisted `expo` at repo root can otherwise resolve a different RN
// copy than the one RN `jest/setup` mocks, breaking winter / TurboModuleRegistry.
module.exports = {
  ...expoPreset,
  moduleNameMapper: {
    ...(expoPreset.moduleNameMapper || {}),
    '^react-native$': reactNativeDir,
    '^react-native/(.*)$': `${reactNativeDir}/$1`,
    '^react$': reactDir,
    '^react/(.*)$': `${reactDir}/$1`,
    '^react-test-renderer$': reactTestRendererDir,
    '^react-test-renderer/(.*)$': `${reactTestRendererDir}/$1`,
    '^scheduler$': schedulerDir,
    '^scheduler/(.*)$': `${schedulerDir}/$1`,
  },
  testTimeout: 20000,
  roots: ['<rootDir>/src', '<rootDir>/__tests__'],
  testMatch: ['**/__tests__/**/*.test.ts', '**/__tests__/**/*.test.tsx'],
  setupFiles: ['<rootDir>/jest.polyfills.js', ...(expoPreset.setupFiles || [])],
  setupFilesAfterEnv: [
    '<rootDir>/jest.setup.js',
    '@testing-library/react-native/extend-expect',
  ],
  collectCoverageFrom: [
    '**/*.{ts,tsx}',
    '!**/*.d.ts',
    '!**/*.test.{ts,tsx}',
    '!**/__tests__/**',
    '!**/node_modules/**',
    '!**/.expo/**',
    '!**/coverage/**',
    '!**/src/types/**',
    '!**/src/navigation/types.ts',
  ],
  coverageThreshold: {
    global: {
      statements: 90,
      branches: 90,
      functions: 90,
      lines: 90,
    },
  },
};
