import { messageWithNetworkHints } from '../apiErrorHint';

describe('messageWithNetworkHints', () => {
  it('includes configured base URL for RN failures (uses jest expo-constants mock)', () => {
    const out = messageWithNetworkHints(new Error('Network request failed'));
    expect(out).toContain('The app tried:');
    expect(out).toContain('register-admin');
    expect(out).toContain('/health');
  });

  it('flags documentation placeholder .xx in API URL', () => {
    const out = messageWithNetworkHints(
      new Error('Network request failed'),
      'http://192.168.0.xx:3000'
    );
    expect(out).toContain('placeholder');
  });

  it('returns enriched copy for web-style fetch failures', () => {
    expect(messageWithNetworkHints(new Error('Failed to fetch'))).toContain('Cannot reach');
  });

  it('passthrough unrelated errors unchanged', () => {
    expect(messageWithNetworkHints(new Error('Email already exists'))).toBe('Email already exists');
    expect(messageWithNetworkHints('weird')).toBe('Unknown error');
  });
});
