import request from 'supertest';
import { createApp } from '../../app';
import { prisma } from '../../db/client';
import { config } from '../../config/env';

describe('Practice Visibility Integration - Draft ≠ Published', () => {
  const app = createApp();
  let learnerToken: string;
  let adminToken: string;
  let testTopicId: string;
  let testNoteId: string;
  let publishedMcqId: string;
  let draftMcqId: string;

  const originalBootstrapEnabled = config.adminBootstrap.enabled;
  const originalBootstrapSecret = config.adminBootstrap.secret;

  beforeAll(async () => {
    await prisma.$connect();

    // Register learner
    await request(app)
      .post('/api/auth/register')
      .send({
        email: 'test-practice-learner@example.com',
        password: 'SecurePassword123!',
      });
    learnerToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-practice-learner@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;

    // Register admin
    config.adminBootstrap.enabled = true;
    config.adminBootstrap.secret = 'practice-test-secret';

    await request(app)
      .post('/api/auth/register-admin')
      .send({
        email: 'test-practice-admin@example.com',
        password: 'SecurePassword123!',
        bootstrapSecret: 'practice-test-secret',
      });

    adminToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-practice-admin@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;

    // Create test topic and note
    const topicResponse = await request(app)
      .post('/api/topics')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Practice Test Topic' });
    testTopicId = topicResponse.body.topic.id;

    const noteResponse = await request(app)
      .post(`/api/topics/${testTopicId}/notes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Practice Test Note',
        blocks: [],
      });
    testNoteId = noteResponse.body.note.id;

    // Create published MCQ
    const publishedResponse = await request(app)
      .post(`/api/notes/${testNoteId}/mcqs`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        stem: 'Published question',
        options: ['A', 'B', 'C', 'D'],
        correctIndex: 0,
        status: 'published',
      });
    publishedMcqId = publishedResponse.body.mcq.id;

    // Create draft MCQ
    const draftResponse = await request(app)
      .post(`/api/notes/${testNoteId}/mcqs`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        stem: 'Draft question',
        options: ['A', 'B', 'C', 'D'],
        correctIndex: 1,
        status: 'draft',
      });
    draftMcqId = draftResponse.body.mcq.id;
  });

  afterAll(async () => {
    config.adminBootstrap.enabled = originalBootstrapEnabled;
    config.adminBootstrap.secret = originalBootstrapSecret;

    await prisma.user.deleteMany({
      where: {
        email: {
          in: ['test-practice-learner@example.com', 'test-practice-admin@example.com'],
        },
      },
    });
    await prisma.$disconnect();
  });

  describe('GET /api/practice/test-published-only', () => {
    it('should return only published MCQs for learner', async () => {
      const response = await request(app)
        .get(`/api/practice/test-published-only?topicId=${testTopicId}`)
        .set('Authorization', `Bearer ${learnerToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('mcqs');
      expect(Array.isArray(response.body.mcqs)).toBe(true);

      // Only published MCQs should be returned
      const mcqIds = response.body.mcqs.map((m: { id: string }) => m.id);
      expect(mcqIds).toContain(publishedMcqId);
      expect(mcqIds).not.toContain(draftMcqId);

      // §4.6 McqPayload — no solution fields for learners
      response.body.mcqs.forEach(
        (mcq: {
          id: string;
          noteId: string;
          stem: string;
          options: string[];
          shuffleSeed: null;
          noteTitle: string;
          topicName: string | null;
          notePreview: string | null;
        }) => {
          expect(mcq).toMatchObject({
            id: expect.any(String),
            noteId: expect.any(String),
            stem: expect.any(String),
            options: expect.arrayContaining([expect.any(String)]),
            shuffleSeed: null,
            noteTitle: expect.any(String),
            topicName: expect.any(String),
            notePreview: null,
          });
          expect(mcq.options).toHaveLength(4);
          expect(mcq).not.toHaveProperty('correctIndex');
          expect(mcq).not.toHaveProperty('explanation');
          expect(mcq).not.toHaveProperty('status');
        }
      );
    });

    it('should return only published MCQs for admin', async () => {
      const response = await request(app)
        .get(`/api/practice/test-published-only?topicId=${testTopicId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('mcqs');

      // Only published MCQs should be returned
      const mcqIds = response.body.mcqs.map((m: { id: string }) => m.id);
      expect(mcqIds).toContain(publishedMcqId);
      expect(mcqIds).not.toContain(draftMcqId);

      response.body.mcqs.forEach((mcq: Record<string, unknown>) => {
        expect(mcq.options).toHaveLength(4);
        expect(mcq.shuffleSeed).toBeNull();
        expect(mcq).not.toHaveProperty('correctIndex');
        expect(mcq).not.toHaveProperty('explanation');
        expect(mcq).not.toHaveProperty('status');
      });
    });

    it('should exclude MCQs from soft-deleted notes', async () => {
      // Create another note with published MCQ
      const noteResponse = await request(app)
        .post(`/api/topics/${testTopicId}/notes`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Note to be deleted',
          blocks: [],
        });
      const deletableNoteId = noteResponse.body.note.id;

      const mcqResponse = await request(app)
        .post(`/api/notes/${deletableNoteId}/mcqs`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          stem: 'Question on deletable note',
          options: ['A', 'B', 'C', 'D'],
          correctIndex: 0,
          status: 'published',
        });
      const deletableMcqId = mcqResponse.body.mcq.id;

      // Soft-delete the note
      await request(app)
        .delete(`/api/notes/${deletableNoteId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      // Query practice endpoint
      const response = await request(app)
        .get(`/api/practice/test-published-only?topicId=${testTopicId}`)
        .set('Authorization', `Bearer ${learnerToken}`)
        .expect(200);

      // MCQ from deleted note should not be returned
      const mcqIds = response.body.mcqs.map((m: { id: string }) => m.id);
      expect(mcqIds).not.toContain(deletableMcqId);
    });

    it('should return 401 without token', async () => {
      const response = await request(app)
        .get(`/api/practice/test-published-only?topicId=${testTopicId}`)
        .expect(401);

      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });
  });
});
