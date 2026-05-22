import request from 'supertest';
import { createApp } from '../../app';
import { prisma } from '../../db/client';
import { config } from '../../config/env';

describe('Topics Integration', () => {
  const app = createApp();
  let learnerToken: string;
  let adminToken: string;

  const originalBootstrapEnabled = config.adminBootstrap.enabled;
  const originalBootstrapSecret = config.adminBootstrap.secret;

  beforeAll(async () => {
    await prisma.$connect();

    // Register learner
    await request(app)
      .post('/api/auth/register')
      .send({
        email: 'test-topics-learner@example.com',
        password: 'SecurePassword123!',
      });
    learnerToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-topics-learner@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;

    // Register admin
    config.adminBootstrap.enabled = true;
    config.adminBootstrap.secret = 'topics-test-secret';

    await request(app)
      .post('/api/auth/register-admin')
      .send({
        email: 'test-topics-admin@example.com',
        password: 'SecurePassword123!',
        bootstrapSecret: 'topics-test-secret',
      });

    adminToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-topics-admin@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;
  });

  afterAll(async () => {
    config.adminBootstrap.enabled = originalBootstrapEnabled;
    config.adminBootstrap.secret = originalBootstrapSecret;

    await prisma.user.deleteMany({
      where: {
        email: {
          contains: 'test-topics',
        },
      },
    });
    await prisma.$disconnect();
  });

  describe('POST /api/topics', () => {
    it('should create topic as admin', async () => {
      const topicName = `Introduction to Astrology ${Date.now()}`;
      const response = await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: topicName,
        })
        .expect(201);

      expect(response.body).toHaveProperty('topic');
      expect(response.body.topic).toMatchObject({
        name: topicName,
      });
      expect(response.body.topic).toHaveProperty('id');
    });

    it('should return 403 FORBIDDEN_ROLE for learner', async () => {
      const response = await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({
          name: 'Forbidden Topic',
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

    it('should return 400 VALIDATION_ERROR for empty name', async () => {
      const response = await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: '',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 401 without token', async () => {
      const response = await request(app)
        .post('/api/topics')
        .send({
          name: 'Unauthorized Topic',
        })
        .expect(401);

      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 409 when creating a duplicate topic name (case/space-insensitive)', async () => {
      const name = `Duplicate Topic ${Date.now()}`;

      await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name })
        .expect(201);

      const duplicate = await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: `  ${name.toUpperCase()}  ` })
        .expect(409);

      expect(duplicate.body).toEqual({
        error: {
          code: 'CONFLICT',
          message: 'Topic already exists',
          details: {},
        },
      });
    });
  });

  describe('GET /api/topics', () => {
    beforeAll(async () => {
      // Create some topics for testing
      await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Test Topic 1' });

      await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Test Topic 2' });
    });

    it('should return topics list for learner', async () => {
      const response = await request(app)
        .get('/api/topics')
        .set('Authorization', `Bearer ${learnerToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('topics');
      expect(Array.isArray(response.body.topics)).toBe(true);
      expect(response.body.topics.length).toBeGreaterThanOrEqual(2);
      expect(response.body.topics[0]).toHaveProperty('id');
      expect(response.body.topics[0]).toHaveProperty('name');
    });

    it('should return topics list for admin', async () => {
      const response = await request(app)
        .get('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('topics');
      expect(Array.isArray(response.body.topics)).toBe(true);
    });

    it('sets Cache-Control with no-store so browsers do not reuse a stale topics list', async () => {
      const response = await request(app)
        .get('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.headers['cache-control']).toMatch(/no-store/i);
    });

    it('admin list collapses legacy duplicate rows with same normalized name', async () => {
      const suffix = Date.now();
      const nameA = `Duplicate Admin List ${suffix}`;
      const nameB = `  duplicate   admin list   ${suffix}  `;

      const first = await prisma.topic.create({ data: { name: nameA } });
      const second = await prisma.topic.create({ data: { name: nameB } });
      expect(first.id).not.toBe(second.id);

      const response = await request(app)
        .get('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const normalizedMatches = response.body.topics.filter(
        (t: { name: string }) =>
          t.name.trim().replace(/\s+/g, ' ').toLocaleLowerCase() ===
          `duplicate admin list ${suffix}`.toLocaleLowerCase()
      );
      expect(normalizedMatches).toHaveLength(1);
    });

    it('should return 401 without token', async () => {
      const response = await request(app)
        .get('/api/topics')
        .expect(401);

      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('DELETE /api/topics/:topicId', () => {
    it('should delete an empty topic as admin', async () => {
      const created = await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: `topic-to-delete-${Date.now()}` })
        .expect(201);
      const topicId = created.body.topic.id;

      await request(app)
        .delete(`/api/topics/${topicId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(204);

      const gone = await prisma.topic.findUnique({ where: { id: topicId } });
      expect(gone).toBeNull();
    });

    it('should return 403 for learner', async () => {
      const created = await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: `topic-learners-cant-delete-${Date.now()}` })
        .expect(201);

      await request(app)
        .delete(`/api/topics/${created.body.topic.id}`)
        .set('Authorization', `Bearer ${learnerToken}`)
        .expect(403);
    });

    it('should return 400 for invalid id', async () => {
      await request(app)
        .delete('/api/topics/not-a-uuid')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);
    });

    it('should return 404 when topic missing', async () => {
      await request(app)
        .delete('/api/topics/00000000-0000-4000-8000-000000000099')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);
    });

    it('deletes legacy duplicates with same normalized name in one request', async () => {
      const suffix = Date.now();
      const first = await prisma.topic.create({
        data: { name: `Legacy Duplicate ${suffix}` },
      });
      const second = await prisma.topic.create({
        data: { name: `  legacy   duplicate   ${suffix}  ` },
      });

      await request(app)
        .delete(`/api/topics/${first.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(204);

      const leftovers = await prisma.topic.findMany({
        where: {
          id: { in: [first.id, second.id] },
        },
      });
      expect(leftovers).toHaveLength(0);
    });

    it('should delete a topic with notes, MCQs, and user attempts', async () => {
      const suffix = Date.now();
      const learnerEmail = `test-topics-delete-learner-${suffix}@example.com`;
      const learnerPassword = 'SecurePassword123!';
      const learnerReg = await request(app)
        .post('/api/auth/register')
        .send({
          email: learnerEmail,
          password: learnerPassword,
        })
        .expect(201);
      const learnerId = learnerReg.body.user.id as string;

      const learnerLogin = await request(app)
        .post('/api/auth/login')
        .send({
          email: learnerEmail,
          password: learnerPassword,
        })
        .expect(200);
      const learnerScopedToken = learnerLogin.body.accessToken as string;

      const topic = await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: `Topic with graph ${suffix}` })
        .expect(201);
      const topicId = topic.body.topic.id as string;

      const note = await request(app)
        .post(`/api/topics/${topicId}/notes`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: `Note ${suffix}`,
          blocks: [],
          sortOrder: 0,
        })
        .expect(201);
      const noteId = note.body.note.id as string;

      const mcq = await request(app)
        .post(`/api/notes/${noteId}/mcqs`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          stem: `Question ${suffix}`,
          options: ['A', 'B', 'C', 'D'],
          correctIndex: 0,
          explanation: 'Because A',
          status: 'published',
        })
        .expect(201);
      const questionId = mcq.body.mcq.id as string;

      const cycle = await prisma.userMcqCycle.create({
        data: {
          userId: learnerId,
          scopeKey: `topic:${topicId}`,
          orderedIds: [questionId],
          nextIndex: 0,
          scopeRevision: 1,
          cycleOrdinal: 1,
        },
      });

      await prisma.userMainAttempt.create({
        data: {
          userId: learnerId,
          cycleId: cycle.id,
          questionId,
          chosenIndex: 0,
          correct: true,
          clientAttemptId: crypto.randomUUID(),
          startedAtMs: BigInt(Date.now()),
        },
      });

      await request(app)
        .delete(`/api/topics/${topicId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(204);

      await request(app)
        .get('/api/topics')
        .set('Authorization', `Bearer ${learnerScopedToken}`)
        .expect(200);

      const [goneTopic, goneNote, goneQuestion, attemptsLeft] = await Promise.all([
        prisma.topic.findUnique({ where: { id: topicId } }),
        prisma.studyNote.findUnique({ where: { id: noteId } }),
        prisma.mcqQuestion.findUnique({ where: { id: questionId } }),
        prisma.userMainAttempt.count({ where: { questionId } }),
      ]);
      expect(goneTopic).toBeNull();
      expect(goneNote).toBeNull();
      expect(goneQuestion).toBeNull();
      expect(attemptsLeft).toBe(0);
    });
  });
});
