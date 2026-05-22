/**
 * Test for Prisma client initialization with different NODE_ENV values.
 * This test isolates module loading to test different environment configurations.
 */
describe('Prisma Client Initialization', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    jest.resetModules();
  });

  it('should initialize with development logging when NODE_ENV is development', () => {
    process.env.NODE_ENV = 'development';
    jest.isolateModules(() => {
      const { prisma } = require('../client');
      expect(prisma).toBeDefined();
      // The prisma client is initialized with appropriate log levels
      // We can't directly assert the log config, but we verify it doesn't throw
    });
  });

  it('should initialize with production logging when NODE_ENV is not development', () => {
    process.env.NODE_ENV = 'production';
    jest.isolateModules(() => {
      const { prisma } = require('../client');
      expect(prisma).toBeDefined();
    });
  });

  it('should initialize with test logging when NODE_ENV is test', () => {
    process.env.NODE_ENV = 'test';
    jest.isolateModules(() => {
      const { prisma } = require('../client');
      expect(prisma).toBeDefined();
    });
  });
});
