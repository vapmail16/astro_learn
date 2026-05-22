import request from 'supertest';
import { createApp } from '../../app';
import { prisma } from '../../db/client';

describe('Auth Routes Error Handling', () => {
  const app = createApp();

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('Internal error handling', () => {
    it('should return 500 INTERNAL_ERROR on register when database fails', async () => {
      // Mock prisma.user.findUnique to throw unexpected error
      const originalFindUnique = prisma.user.findUnique;
      prisma.user.findUnique = jest.fn().mockRejectedValue(new Error('Database connection failed'));

      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test-error@example.com',
          password: 'SecurePassword123!',
        })
        .expect(500);

      expect(response.body).toEqual({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred',
          details: {},
        },
      });

      // Restore
      prisma.user.findUnique = originalFindUnique;
    });

    it('should return 500 INTERNAL_ERROR on register-admin when database fails', async () => {
      // Enable bootstrap with a valid secret
      const { config } = require('../../config/env');
      const originalEnabled = config.adminBootstrap.enabled;
      const originalSecret = config.adminBootstrap.secret;
      config.adminBootstrap.enabled = true;
      config.adminBootstrap.secret = 'test-secret';

      const originalFindUnique = prisma.user.findUnique;
      prisma.user.findUnique = jest.fn().mockRejectedValue(new Error('Database connection failed'));

      const response = await request(app)
        .post('/api/auth/register-admin')
        .send({
          email: 'admin-error@example.com',
          password: 'SecurePassword123!',
          bootstrapSecret: 'test-secret',
        })
        .expect(500);

      expect(response.body.error.code).toBe('INTERNAL_ERROR');

      // Restore
      prisma.user.findUnique = originalFindUnique;
      config.adminBootstrap.enabled = originalEnabled;
      config.adminBootstrap.secret = originalSecret;
    });

    it('should return 500 INTERNAL_ERROR on login when database fails', async () => {
      const originalFindUnique = prisma.user.findUnique;
      prisma.user.findUnique = jest.fn().mockRejectedValue(new Error('Database connection failed'));

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
          password: 'SecurePassword123!',
        })
        .expect(500);

      expect(response.body.error.code).toBe('INTERNAL_ERROR');

      prisma.user.findUnique = originalFindUnique;
    });

    it('should return 500 INTERNAL_ERROR on /me when unexpected error occurs', async () => {
      // First create a valid token
      await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test-me-error@example.com',
          password: 'SecurePassword123!',
        });

      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test-me-error@example.com',
          password: 'SecurePassword123!',
        });

      const token = loginRes.body.accessToken;

      // Mock findUnique to throw an error (not return null, but actually throw)
      const originalFindUnique = prisma.user.findUnique;
      prisma.user.findUnique = jest.fn().mockImplementation(() => {
        throw new Error('Unexpected database error');
      });

      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(500);

      expect(response.body.error.code).toBe('INTERNAL_ERROR');

      prisma.user.findUnique = originalFindUnique;

      // Cleanup
      await prisma.user.deleteMany({
        where: { email: 'test-me-error@example.com' },
      });
    });

    it('should return 500 INTERNAL_ERROR on register-admin when create fails', async () => {
      const { config } = require('../../config/env');
      const originalEnabled = config.adminBootstrap.enabled;
      const originalSecret = config.adminBootstrap.secret;
      config.adminBootstrap.enabled = true;
      config.adminBootstrap.secret = 'test-create-secret';

      // Mock findUnique to return null (user doesn't exist), but create to fail
      const originalFindUnique = prisma.user.findUnique;
      const originalCreate = prisma.user.create;
      prisma.user.findUnique = jest.fn().mockResolvedValue(null);
      prisma.user.create = jest.fn().mockRejectedValue(new Error('Create failed'));

      const response = await request(app)
        .post('/api/auth/register-admin')
        .send({
          email: 'admin-create-error@example.com',
          password: 'SecurePassword123!',
          bootstrapSecret: 'test-create-secret',
        })
        .expect(500);

      expect(response.body.error.code).toBe('INTERNAL_ERROR');

      // Restore
      prisma.user.findUnique = originalFindUnique;
      prisma.user.create = originalCreate;
      config.adminBootstrap.enabled = originalEnabled;
      config.adminBootstrap.secret = originalSecret;
    });

    it('should return 500 INTERNAL_ERROR on register when create fails', async () => {
      // Mock findUnique to return null, but create to fail
      const originalFindUnique = prisma.user.findUnique;
      const originalCreate = prisma.user.create;
      prisma.user.findUnique = jest.fn().mockResolvedValue(null);
      prisma.user.create = jest.fn().mockRejectedValue(new Error('Create failed'));

      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'register-create-error@example.com',
          password: 'SecurePassword123!',
        })
        .expect(500);

      expect(response.body.error.code).toBe('INTERNAL_ERROR');

      // Restore
      prisma.user.findUnique = originalFindUnique;
      prisma.user.create = originalCreate;
    });
  });
});
