import request from 'supertest';
import { createApp } from '../../app';
import { prisma } from '../../db/client';
import { config } from '../../config/env';

describe('MCQs Integration', () => {
  const app = createApp();
  let learnerToken: string;
  let adminToken: string;
  let testTopicId: string;
  let testNoteId: string;

  const originalBootstrapEnabled = config.adminBootstrap.enabled;
  const originalBootstrapSecret = config.adminBootstrap.secret;

  beforeAll(async () => {
    await prisma.$connect();

    // Register learner
    await request(app)
      .post('/api/auth/register')
      .send({
        email: 'test-mcqs-learner@example.com',
        password: 'SecurePassword123!',
      });
    learnerToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-mcqs-learner@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;

    // Register admin
    config.adminBootstrap.enabled = true;
    config.adminBootstrap.secret = 'mcqs-test-secret';

    await request(app)
      .post('/api/auth/register-admin')
      .send({
        email: 'test-mcqs-admin@example.com',
        password: 'SecurePassword123!',
        bootstrapSecret: 'mcqs-test-secret',
      });

    adminToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-mcqs-admin@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;

    // Create test topic and note
    const topicResponse = await request(app)
      .post('/api/topics')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Test Topic for MCQs' });
    testTopicId = topicResponse.body.topic.id;

    const noteResponse = await request(app)
      .post(`/api/topics/${testTopicId}/notes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Test Note for MCQs',
        blocks: [],
      });
    testNoteId = noteResponse.body.note.id;
  });

  afterAll(async () => {
    config.adminBootstrap.enabled = originalBootstrapEnabled;
    config.adminBootstrap.secret = originalBootstrapSecret;

    await prisma.user.deleteMany({
      where: {
        email: {
          contains: 'test-mcqs',
        },
      },
    });
    await prisma.$disconnect();
  });

  describe('POST /api/notes/:noteId/mcqs', () => {
    it('should create MCQ as admin with default draft status', async () => {
      const response = await request(app)
        .post(`/api/notes/${testNoteId}/mcqs`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          stem: 'What is the first house in astrology?',
          options: ['Ascendant', 'Midheaven', 'Descendant', 'IC'],
          correctIndex: 0,
          explanation: 'The first house represents the self and is also known as the Ascendant.',
        })
        .expect(201);

      expect(response.body).toHaveProperty('mcq');
      expect(response.body.mcq).toMatchObject({
        stem: 'What is the first house in astrology?',
        options: ['Ascendant', 'Midheaven', 'Descendant', 'IC'],
        correctIndex: 0,
        explanation: 'The first house represents the self and is also known as the Ascendant.',
        status: 'draft',
      });
      expect(response.body.mcq).toHaveProperty('id');
      expect(response.body.mcq).toHaveProperty('noteId', testNoteId);
    });

    it('should create MCQ with published status', async () => {
      const response = await request(app)
        .post(`/api/notes/${testNoteId}/mcqs`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          stem: 'Which planet rules communication?',
          options: ['Mercury', 'Venus', 'Mars', 'Jupiter'],
          correctIndex: 0,
          status: 'published',
        })
        .expect(201);

      expect(response.body.mcq.status).toBe('published');
    });

    it('should return 403 FORBIDDEN_ROLE for learner', async () => {
      const response = await request(app)
        .post(`/api/notes/${testNoteId}/mcqs`)
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({
          stem: 'Forbidden question',
          options: ['A', 'B', 'C', 'D'],
          correctIndex: 0,
        })
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN_ROLE');
    });

    it('should return 400 for invalid number of options', async () => {
      const response = await request(app)
        .post(`/api/notes/${testNoteId}/mcqs`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          stem: 'Invalid options',
          options: ['A', 'B', 'C'], // Only 3 options
          correctIndex: 0,
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 for invalid correctIndex', async () => {
      const response = await request(app)
        .post(`/api/notes/${testNoteId}/mcqs`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          stem: 'Invalid index',
          options: ['A', 'B', 'C', 'D'],
          correctIndex: 4, // Out of range
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 404 for non-existent note', async () => {
      const response = await request(app)
        .post('/api/notes/00000000-0000-0000-0000-000000000000/mcqs')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          stem: 'Orphan question',
          options: ['A', 'B', 'C', 'D'],
          correctIndex: 0,
        })
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('GET /api/notes/:noteId/mcqs', () => {
    beforeAll(async () => {
      // Create some test MCQs
      await request(app)
        .post(`/api/notes/${testNoteId}/mcqs`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          stem: 'Draft question',
          options: ['A', 'B', 'C', 'D'],
          correctIndex: 0,
          status: 'draft',
        });

      await request(app)
        .post(`/api/notes/${testNoteId}/mcqs`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          stem: 'Published question',
          options: ['A', 'B', 'C', 'D'],
          correctIndex: 1,
          status: 'published',
        });
    });

    it('should return all MCQs (draft + published) for admin', async () => {
      const response = await request(app)
        .get(`/api/notes/${testNoteId}/mcqs`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('mcqs');
      expect(Array.isArray(response.body.mcqs)).toBe(true);
      expect(response.body.mcqs.length).toBeGreaterThanOrEqual(2);

      // Check both draft and published are included
      const statuses = response.body.mcqs.map((m: { status: string }) => m.status);
      expect(statuses).toContain('draft');
      expect(statuses).toContain('published');
    });

    it('should return 403 FORBIDDEN_ROLE for learner', async () => {
      const response = await request(app)
        .get(`/api/notes/${testNoteId}/mcqs`)
        .set('Authorization', `Bearer ${learnerToken}`)
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN_ROLE');
    });

    it('should return 404 for non-existent note', async () => {
      const response = await request(app)
        .get('/api/notes/00000000-0000-0000-0000-000000000000/mcqs')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PATCH /api/mcqs/:mcqId', () => {
    let mcqId: string;

    beforeAll(async () => {
      const mcqResponse = await request(app)
        .post(`/api/notes/${testNoteId}/mcqs`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          stem: 'Question to update',
          options: ['A', 'B', 'C', 'D'],
          correctIndex: 0,
        });
      mcqId = mcqResponse.body.mcq.id;
    });

    it('should update MCQ as admin', async () => {
      const response = await request(app)
        .patch(`/api/mcqs/${mcqId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          stem: 'Updated question',
          status: 'published',
        })
        .expect(200);

      expect(response.body.mcq).toMatchObject({
        id: mcqId,
        stem: 'Updated question',
        status: 'published',
      });
    });

    it('should return 403 FORBIDDEN_ROLE for learner', async () => {
      const response = await request(app)
        .patch(`/api/mcqs/${mcqId}`)
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({
          stem: 'Forbidden update',
        })
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN_ROLE');
    });

    it('should return 404 for non-existent MCQ', async () => {
      const response = await request(app)
        .patch('/api/mcqs/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          stem: 'Ghost update',
        })
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 400 for invalid options length', async () => {
      const response = await request(app)
        .patch(`/api/mcqs/${mcqId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          options: ['A', 'B'], // Only 2 options
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('DELETE /api/mcqs/:mcqId', () => {
    let mcqId: string;

    beforeEach(async () => {
      const mcqResponse = await request(app)
        .post(`/api/notes/${testNoteId}/mcqs`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          stem: 'Question to delete',
          options: ['A', 'B', 'C', 'D'],
          correctIndex: 0,
        });
      mcqId = mcqResponse.body.mcq.id;
    });

    it('should soft-delete MCQ as admin', async () => {
      await request(app)
        .delete(`/api/mcqs/${mcqId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(204);

      // Verify soft-deleted
      const mcqInDb = await prisma.mcqQuestion.findUnique({
        where: { id: mcqId },
      });
      expect(mcqInDb?.deletedAt).not.toBeNull();
    });

    it('should return 403 FORBIDDEN_ROLE for learner', async () => {
      const response = await request(app)
        .delete(`/api/mcqs/${mcqId}`)
        .set('Authorization', `Bearer ${learnerToken}`)
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN_ROLE');
    });

    it('should return 404 for non-existent MCQ', async () => {
      const response = await request(app)
        .delete('/api/mcqs/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });
});
