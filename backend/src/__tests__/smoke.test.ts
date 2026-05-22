import request from 'supertest';
import { createApp } from '../app';
import { prisma } from '../db/client';

describe('Phase 0 Smoke Tests', () => {
  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('Database connectivity', () => {
    it('should connect to Postgres', async () => {
      const result = await prisma.$queryRaw`SELECT 1 as result`;
      expect(result).toBeDefined();
    });

    it('should have migrations applied', async () => {
      // Check that the users table exists
      const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
        SELECT tablename FROM pg_tables WHERE schemaname = 'public'
      `;
      const tableNames = tables.map(t => t.tablename);

      expect(tableNames).toContain('users');
      expect(tableNames).toContain('topics');
      expect(tableNames).toContain('study_notes');
      expect(tableNames).toContain('uploads');
      expect(tableNames).toContain('mcq_questions');
      expect(tableNames).toContain('user_mcq_cycles');
      expect(tableNames).toContain('user_main_attempts');
    });
  });

  describe('GET /health', () => {
    it('should return 200 with status ok', async () => {
      const app = createApp();
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body).toEqual({ status: 'ok' });
    });
  });

  describe('OPTIONS preflight (dev/test CORS for Expo web)', () => {
    it('responds with CORS headers for localhost Expo dev origin', async () => {
      const app = createApp();
      const res = await request(app)
        .options('/api/auth/login')
        .set('Origin', 'http://localhost:8081')
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'content-type,authorization');

      expect(res.status).toBe(204);
      expect(res.headers['access-control-allow-origin']).toBe('http://localhost:8081');
      expect(res.headers['access-control-allow-credentials']).toBe('true');
    });
  });
});
