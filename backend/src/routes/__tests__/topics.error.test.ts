import request from 'supertest';
import { createApp } from '../../app';
import { prisma } from '../../db/client';
import { config } from '../../config/env';

describe('Topics Error Handling', () => {
  const app = createApp();
  let adminToken: string;

  const originalBootstrapEnabled = config.adminBootstrap.enabled;
  const originalBootstrapSecret = config.adminBootstrap.secret;

  beforeAll(async () => {
    await prisma.$connect();

    config.adminBootstrap.enabled = true;
    config.adminBootstrap.secret = 'topics-error-secret';

    await request(app)
      .post('/api/auth/register-admin')
      .send({
        email: 'test-topics-error-admin@example.com',
        password: 'SecurePassword123!',
        bootstrapSecret: 'topics-error-secret',
      });

    adminToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-topics-error-admin@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;
  });

  afterAll(async () => {
    config.adminBootstrap.enabled = originalBootstrapEnabled;
    config.adminBootstrap.secret = originalBootstrapSecret;

    await prisma.user.deleteMany({
      where: {
        email: {
          contains: 'test-topics-error',
        },
      },
    });
    await prisma.$disconnect();
  });

  it('should return INTERNAL_ERROR when database fails on GET', async () => {
    jest.spyOn(prisma.topic, 'findMany').mockRejectedValueOnce(new Error('DB error'));

    const response = await request(app)
      .get('/api/topics')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');

    jest.restoreAllMocks();
  });

  it('should return INTERNAL_ERROR when database fails on POST', async () => {
    jest.spyOn(prisma.topic, 'create').mockRejectedValueOnce(new Error('DB error'));

    const response = await request(app)
      .post('/api/topics')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Test Topic',
      })
      .expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');

    jest.restoreAllMocks();
  });
});
