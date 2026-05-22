import request from 'supertest';
import { createApp } from '../../app';
import { prisma } from '../../db/client';
import { config } from '../../config/env';

describe('RBAC Integration - Learner 403 on Authoring Routes', () => {
  const app = createApp();
  let learnerToken: string;
  let adminToken: string;

  // Save original config
  const originalBootstrapEnabled = config.adminBootstrap.enabled;
  const originalBootstrapSecret = config.adminBootstrap.secret;

  beforeAll(async () => {
    await prisma.$connect();

    // Register learner
    await request(app)
      .post('/api/auth/register')
      .send({
        email: 'test-rbac-learner@example.com',
        password: 'SecurePassword123!',
      });
    learnerToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-rbac-learner@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;

    // Register admin
    config.adminBootstrap.enabled = true;
    config.adminBootstrap.secret = 'rbac-test-secret';

    await request(app)
      .post('/api/auth/register-admin')
      .send({
        email: 'test-rbac-admin@example.com',
        password: 'SecurePassword123!',
        bootstrapSecret: 'rbac-test-secret',
      });

    adminToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-rbac-admin@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;
  });

  afterAll(async () => {
    // Restore original config
    config.adminBootstrap.enabled = originalBootstrapEnabled;
    config.adminBootstrap.secret = originalBootstrapSecret;

    // Clean up
    await prisma.user.deleteMany({
      where: {
        email: {
          contains: 'test-rbac',
        },
      },
    });
    await prisma.$disconnect();
  });

  describe('POST /api/topics - Create topic', () => {
    it('should return 403 FORBIDDEN_ROLE for learner', async () => {
      const response = await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({
          name: 'Test Topic',
        })
        .expect(403);

      expect(response.body).toEqual({
        error: {
          code: 'FORBIDDEN_ROLE',
          message: 'Admin role required',
          details: {},
        },
      });
    });

    it('should allow admin access', async () => {
      const response = await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Test Topic',
        })
        .expect(201); // Phase 2: fully implemented

      expect(response.body).toHaveProperty('topic');
      expect(response.body.topic.name).toBe('Test Topic');
    });
  });

  describe('GET /api/topics - List topics', () => {
    it('should allow learner access', async () => {
      const response = await request(app)
        .get('/api/topics')
        .set('Authorization', `Bearer ${learnerToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('topics');
      expect(Array.isArray(response.body.topics)).toBe(true);
    });

    it('should allow admin access', async () => {
      const response = await request(app)
        .get('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('topics');
    });
  });
});
