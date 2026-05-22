describe('Environment Configuration', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('should validate correct environment variables', () => {
    process.env = {
      ...originalEnv,
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
      JWT_SECRET: 'a-very-long-secret-key-at-least-32-chars-long',
      JWT_EXPIRES_IN: '604800',
      ADMIN_BOOTSTRAP_ENABLED: 'false',
      ADMIN_BOOTSTRAP_SECRET: 'bootstrap-secret',
      UPLOAD_DIR: './uploads',
      MAX_UPLOAD_SIZE_MB: '15',
      PORT: '3000',
      NODE_ENV: 'test',
      BCRYPT_ROUNDS: '10',
    };

    const { config } = require('../env');

    expect(config.database.url).toBe('postgresql://user:pass@localhost:5432/test');
    expect(config.jwt.secret).toBe('a-very-long-secret-key-at-least-32-chars-long');
    expect(config.jwt.expiresIn).toBe(604800);
    expect(config.adminBootstrap.enabled).toBe(false);
    expect(config.adminBootstrap.secret).toBe('bootstrap-secret');
    expect(config.upload.dir).toBe('./uploads');
    expect(config.upload.maxSizeMB).toBe(15);
    expect(config.server.port).toBe(3000);
    expect(config.server.nodeEnv).toBe('test');
    expect(config.bcrypt.rounds).toBe(10);
  });

  it('should set bootstrap enabled to true when specified', () => {
    process.env = {
      ...originalEnv,
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
      JWT_SECRET: 'a-very-long-secret-key-at-least-32-chars-long',
      ADMIN_BOOTSTRAP_ENABLED: 'true',
      ADMIN_BOOTSTRAP_SECRET: 'bootstrap-secret',
      BCRYPT_ROUNDS: '10',
    };

    const { config } = require('../env');
    expect(config.adminBootstrap.enabled).toBe(true);
  });

  it('should use default values for optional fields', () => {
    process.env = {
      ...originalEnv,
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
      JWT_SECRET: 'a-very-long-secret-key-at-least-32-chars-long',
      ADMIN_BOOTSTRAP_SECRET: 'bootstrap-secret',
      NODE_ENV: 'development', // Explicitly set to test the default
    };
    // Inherited shell/CI env (e.g. BCRYPT_ROUNDS from `.env`) must not override Zod defaults in this case
    delete process.env.BCRYPT_ROUNDS;
    delete process.env.JWT_EXPIRES_IN;
    delete process.env.UPLOAD_DIR;
    delete process.env.MAX_UPLOAD_SIZE_MB;
    delete process.env.PORT;
    delete process.env.ADMIN_BOOTSTRAP_ENABLED;

    const { config } = require('../env');

    expect(config.jwt.expiresIn).toBe(604800);
    expect(config.adminBootstrap.enabled).toBe(false);
    expect(config.upload.dir).toBe('./uploads');
    expect(config.upload.maxSizeMB).toBe(15);
    expect(config.server.port).toBe(3000);
    expect(config.server.nodeEnv).toBe('development');
    expect(config.bcrypt.rounds).toBe(12);
  });

  it('should throw error for invalid JWT_SECRET (too short)', () => {
    process.env = {
      ...originalEnv,
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
      JWT_SECRET: 'short',
      ADMIN_BOOTSTRAP_SECRET: 'bootstrap-secret',
    };

    // Suppress console.error for this test
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

    expect(() => {
      jest.isolateModules(() => {
        require('../env');
      });
    }).toThrow('Invalid environment configuration');

    consoleErrorSpy.mockRestore();
  });

  it('should throw error for missing DATABASE_URL', () => {
    process.env = {
      ...originalEnv,
      JWT_SECRET: 'a-very-long-secret-key-at-least-32-chars-long',
      ADMIN_BOOTSTRAP_SECRET: 'bootstrap-secret',
    };
    delete process.env.DATABASE_URL;

    // Suppress console.error for this test
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

    expect(() => {
      jest.isolateModules(() => {
        require('../env');
      });
    }).toThrow('Invalid environment configuration');

    consoleErrorSpy.mockRestore();
  });
});
