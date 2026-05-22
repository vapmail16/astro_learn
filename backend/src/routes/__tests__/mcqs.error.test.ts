import request from 'supertest';
import { createApp } from '../../app';
import { prisma } from '../../db/client';
import { config } from '../../config/env';

describe('MCQs Error Handling', () => {
  const app = createApp();
  let adminToken: string;
  let testTopicId: string;
  let testNoteId: string;
  let testMcqId: string;

  const originalBootstrapEnabled = config.adminBootstrap.enabled;
  const originalBootstrapSecret = config.adminBootstrap.secret;

  beforeAll(async () => {
    await prisma.$connect();

    config.adminBootstrap.enabled = true;
    config.adminBootstrap.secret = 'mcqs-error-secret';

    await request(app)
      .post('/api/auth/register-admin')
      .send({
        email: 'test-mcqs-error-admin@example.com',
        password: 'SecurePassword123!',
        bootstrapSecret: 'mcqs-error-secret',
      });

    adminToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-mcqs-error-admin@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;

    // Create test topic, note, and MCQ
    const topicResponse = await request(app)
      .post('/api/topics')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Error Test Topic' });
    testTopicId = topicResponse.body.topic.id;

    const noteResponse = await request(app)
      .post(`/api/topics/${testTopicId}/notes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Error Test Note',
        blocks: [],
      });
    testNoteId = noteResponse.body.note.id;

    const mcqResponse = await request(app)
      .post(`/api/notes/${testNoteId}/mcqs`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        stem: 'Error Test MCQ',
        options: ['A', 'B', 'C', 'D'],
        correctIndex: 0,
      });
    testMcqId = mcqResponse.body.mcq.id;
  });

  afterAll(async () => {
    config.adminBootstrap.enabled = originalBootstrapEnabled;
    config.adminBootstrap.secret = originalBootstrapSecret;

    await prisma.user.deleteMany({
      where: {
        email: {
          contains: 'test-mcqs-error',
        },
      },
    });
    await prisma.$disconnect();
  });

  it('should return INTERNAL_ERROR when database fails on GET notes MCQs', async () => {
    jest.spyOn(prisma.mcqQuestion, 'findMany').mockRejectedValueOnce(new Error('DB error'));

    const response = await request(app)
      .get(`/api/notes/${testNoteId}/mcqs`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');

    jest.restoreAllMocks();
  });

  it('should return INTERNAL_ERROR when database fails on POST MCQ', async () => {
    jest.spyOn(prisma.mcqQuestion, 'create').mockRejectedValueOnce(new Error('DB error'));

    const response = await request(app)
      .post(`/api/notes/${testNoteId}/mcqs`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        stem: 'Test MCQ',
        options: ['A', 'B', 'C', 'D'],
        correctIndex: 0,
      })
      .expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');

    jest.restoreAllMocks();
  });

  it('should return INTERNAL_ERROR when database fails on PATCH MCQ', async () => {
    jest.spyOn(prisma.mcqQuestion, 'update').mockRejectedValueOnce(new Error('DB error'));

    const response = await request(app)
      .patch(`/api/mcqs/${testMcqId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        stem: 'Updated MCQ',
      })
      .expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');

    jest.restoreAllMocks();
  });

  it('should return INTERNAL_ERROR when database fails on DELETE MCQ', async () => {
    jest.spyOn(prisma.mcqQuestion, 'update').mockRejectedValueOnce(new Error('DB error'));

    const response = await request(app)
      .delete(`/api/mcqs/${testMcqId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');

    jest.restoreAllMocks();
  });
});
