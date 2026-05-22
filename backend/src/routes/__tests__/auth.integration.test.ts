import request from 'supertest';
import { createApp } from '../../app';
import { prisma } from '../../db/client';
import { config } from '../../config/env';

describe('Auth Routes Integration', () => {
  const app = createApp();

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    // Clean up test users
    await prisma.user.deleteMany({
      where: {
        email: {
          contains: 'test-auth',
        },
      },
    });
    await prisma.$disconnect();
  });

  describe('POST /api/auth/register', () => {
    it('should register a new learner user', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test-auth-learner@example.com',
          password: 'SecurePassword123!',
        })
        .expect(201);

      expect(response.body).toHaveProperty('user');
      expect(response.body.user).toMatchObject({
        email: 'test-auth-learner@example.com',
        role: 'learner',
      });
      expect(response.body.user).toHaveProperty('id');
      expect(response.body.user).not.toHaveProperty('passwordHash');
    });

    it('should return 409 for duplicate email', async () => {
      // Create user first
      await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test-auth-duplicate@example.com',
          password: 'SecurePassword123!',
        })
        .expect(201);

      // Try to register again with same email
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test-auth-duplicate@example.com',
          password: 'DifferentPassword456!',
        })
        .expect(409);

      expect(response.body).toEqual({
        error: {
          code: 'DUPLICATE_EMAIL',
          message: 'Email already exists',
          details: {},
        },
      });
    });

    it('should return 400 for invalid email', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'not-an-email',
          password: 'SecurePassword123!',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 for short password', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test@example.com',
          password: 'short',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/register-admin', () => {
    const originalEnabled = config.adminBootstrap.enabled;
    const originalSecret = config.adminBootstrap.secret;

    beforeEach(() => {
      // Reset config for each test
      config.adminBootstrap.enabled = false;
      config.adminBootstrap.secret = 'test-bootstrap-secret';
    });

    afterEach(() => {
      config.adminBootstrap.enabled = originalEnabled;
      config.adminBootstrap.secret = originalSecret;
    });

    it('should return 403 BOOTSTRAP_DISABLED when not enabled', async () => {
      config.adminBootstrap.enabled = false;

      const response = await request(app)
        .post('/api/auth/register-admin')
        .send({
          email: 'admin@example.com',
          password: 'SecurePassword123!',
          bootstrapSecret: 'test-bootstrap-secret',
        })
        .expect(403);

      expect(response.body).toEqual({
        error: {
          code: 'BOOTSTRAP_DISABLED',
          message: 'Admin bootstrap is disabled',
          details: {},
        },
      });
    });

    it('should return 403 BOOTSTRAP_FORBIDDEN for wrong secret', async () => {
      config.adminBootstrap.enabled = true;
      config.adminBootstrap.secret = 'correct-secret';

      const response = await request(app)
        .post('/api/auth/register-admin')
        .send({
          email: 'admin@example.com',
          password: 'SecurePassword123!',
          bootstrapSecret: 'wrong-secret',
        })
        .expect(403);

      expect(response.body).toEqual({
        error: {
          code: 'BOOTSTRAP_FORBIDDEN',
          message: 'Invalid bootstrap secret',
          details: {},
        },
      });
    });

    it('should register admin when enabled with correct secret', async () => {
      config.adminBootstrap.enabled = true;
      config.adminBootstrap.secret = 'correct-secret';

      const response = await request(app)
        .post('/api/auth/register-admin')
        .send({
          email: 'test-auth-admin@example.com',
          password: 'SecurePassword123!',
          bootstrapSecret: 'correct-secret',
        })
        .expect(201);

      expect(response.body).toHaveProperty('user');
      expect(response.body.user).toMatchObject({
        email: 'test-auth-admin@example.com',
        role: 'admin',
      });
    });

    it('should return 409 for duplicate email', async () => {
      config.adminBootstrap.enabled = true;
      config.adminBootstrap.secret = 'correct-secret';

      // Register first admin
      await request(app)
        .post('/api/auth/register-admin')
        .send({
          email: 'test-auth-admin-dup@example.com',
          password: 'SecurePassword123!',
          bootstrapSecret: 'correct-secret',
        })
        .expect(201);

      // Try again
      const response = await request(app)
        .post('/api/auth/register-admin')
        .send({
          email: 'test-auth-admin-dup@example.com',
          password: 'DifferentPassword456!',
          bootstrapSecret: 'correct-secret',
        })
        .expect(409);

      expect(response.body.error.code).toBe('DUPLICATE_EMAIL');
    });

    it('should return 400 for invalid email on register-admin', async () => {
      config.adminBootstrap.enabled = true;
      config.adminBootstrap.secret = 'test-secret';

      const response = await request(app)
        .post('/api/auth/register-admin')
        .send({
          email: 'not-an-email',
          password: 'SecurePassword123!',
          bootstrapSecret: 'test-secret',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 for short password on register-admin', async () => {
      config.adminBootstrap.enabled = true;
      config.adminBootstrap.secret = 'test-secret';

      const response = await request(app)
        .post('/api/auth/register-admin')
        .send({
          email: 'admin@example.com',
          password: 'short',
          bootstrapSecret: 'test-secret',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeAll(async () => {
      // Create test users
      await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test-auth-login@example.com',
          password: 'SecurePassword123!',
        });
    });

    it('should login successfully and return accessToken', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test-auth-login@example.com',
          password: 'SecurePassword123!',
        })
        .expect(200);

      expect(response.body).toHaveProperty('accessToken');
      expect(response.body).toHaveProperty('expiresIn');
      expect(response.body).toHaveProperty('user');
      expect(response.body.user).toMatchObject({
        email: 'test-auth-login@example.com',
        role: 'learner',
      });
      expect(typeof response.body.accessToken).toBe('string');
      expect(response.body.expiresIn).toBe(config.jwt.expiresIn);
    });

    it('should return 401 for wrong password', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test-auth-login@example.com',
          password: 'WrongPassword!',
        })
        .expect(401);

      expect(response.body).toEqual({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid email or password',
          details: {},
        },
      });
    });

    it('should return 401 for non-existent email', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'SecurePassword123!',
        })
        .expect(401);

      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 400 for invalid email format', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'not-an-email',
          password: 'SecurePassword123!',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 for empty password', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
          password: '',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/logout', () => {
    let testToken: string;

    beforeAll(async () => {
      // Create a user and get token for logout tests
      await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test-logout@example.com',
          password: 'SecurePassword123!',
        });

      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test-logout@example.com',
          password: 'SecurePassword123!',
        });

      testToken = loginRes.body.accessToken;
    });

    it('should return 204 on logout with valid token', async () => {
      await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${testToken}`)
        .expect(204);
    });

    it('should return 401 without token', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .expect(401);

      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 401 with invalid token', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', 'Bearer invalid.token')
        .expect(401);

      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('GET /api/auth/me', () => {
    let learnerToken: string;

    beforeAll(async () => {
      // Register and login to get token
      await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test-auth-me@example.com',
          password: 'SecurePassword123!',
        });

      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test-auth-me@example.com',
          password: 'SecurePassword123!',
        });

      learnerToken = loginResponse.body.accessToken;
    });

    it('should return user info with valid token', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${learnerToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('user');
      expect(response.body.user).toMatchObject({
        email: 'test-auth-me@example.com',
        role: 'learner',
      });
    });

    it('should return 401 without token', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .expect(401);

      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 401 with invalid token', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.token.here')
        .expect(401);

      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 401 when user is deleted after token issued', async () => {
      // Register a user
      await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test-deleted-user@example.com',
          password: 'SecurePassword123!',
        });

      // Get token
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test-deleted-user@example.com',
          password: 'SecurePassword123!',
        });

      const token = loginResponse.body.accessToken;

      // Delete the user
      await prisma.user.deleteMany({
        where: { email: 'test-deleted-user@example.com' },
      });

      // Try to use the token
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);

      expect(response.body.error.code).toBe('UNAUTHORIZED');
      expect(response.body.error.message).toBe('User not found');
    });
  });
});
