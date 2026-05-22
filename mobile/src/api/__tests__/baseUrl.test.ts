describe('getApiBaseUrl', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  it('returns trimmed extra.apiUrl when Expo provides one', () => {
    jest.doMock('expo-constants', () => ({
      __esModule: true,
      default: {
        expoConfig: {
          extra: { apiUrl: '  http://192.168.1.50:3000  ' },
        },
      },
    }));

    const { getApiBaseUrl } = require('../baseUrl');

    expect(getApiBaseUrl()).toBe('http://192.168.1.50:3000');
  });

  it('falls back to localhost when apiUrl is missing', () => {
    jest.doMock('expo-constants', () => ({
      __esModule: true,
      default: {
        expoConfig: {},
      },
    }));

    const { getApiBaseUrl } = require('../baseUrl');

    expect(getApiBaseUrl()).toBe('http://localhost:3000');
  });
});
