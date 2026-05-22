import request from 'supertest';
import { createApp } from '../../app';
import { prisma } from '../../db/client';
import { config } from '../../config/env';

describe('Notes Error Handling', () => {
  const app = createApp();
  let adminToken: string;
  let testTopicId: string;
  let testNoteId: string;

  const originalBootstrapEnabled = config.adminBootstrap.enabled;
  const originalBootstrapSecret = config.adminBootstrap.secret;

  beforeAll(async () => {
    await prisma.$connect();

    config.adminBootstrap.enabled = true;
    config.adminBootstrap.secret = 'notes-error-secret';

    await request(app)
      .post('/api/auth/register-admin')
      .send({
        email: 'test-notes-error-admin@example.com',
        password: 'SecurePassword123!',
        bootstrapSecret: 'notes-error-secret',
      });

    adminToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-notes-error-admin@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;

    // Create test topic
    const topicResponse = await request(app)
      .post('/api/topics')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Error Test Topic' });
    testTopicId = topicResponse.body.topic.id;

    // Create test note
    const noteResponse = await request(app)
      .post(`/api/topics/${testTopicId}/notes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Error Test Note',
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
          contains: 'test-notes-error',
        },
      },
    });
    await prisma.$disconnect();
  });

  it('should return NOT_FOUND when topic does not exist on GET notes list', async () => {
    const response = await request(app)
      .get('/api/topics/00000000-0000-0000-0000-000000000000/notes')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('should return INTERNAL_ERROR when database fails on GET notes list', async () => {
    jest.spyOn(prisma.studyNote, 'findMany').mockRejectedValueOnce(new Error('DB error'));

    const response = await request(app)
      .get(`/api/topics/${testTopicId}/notes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');

    jest.restoreAllMocks();
  });

  it('should return VALIDATION_ERROR for invalid blocks on POST', async () => {
    const response = await request(app)
      .post(`/api/topics/${testTopicId}/notes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Invalid Blocks',
        blocks: [
          {
            id: 'not-a-uuid',
            type: 'paragraph',
            text: 'text',
          },
        ],
      })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('should return INTERNAL_ERROR when database fails on POST note', async () => {
    jest.spyOn(prisma.studyNote, 'create').mockRejectedValueOnce(new Error('DB error'));

    const response = await request(app)
      .post(`/api/topics/${testTopicId}/notes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Test Note',
        blocks: [],
      })
      .expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');

    jest.restoreAllMocks();
  });

  it('should return INTERNAL_ERROR when database fails on GET note', async () => {
    jest.spyOn(prisma.studyNote, 'findFirst').mockRejectedValueOnce(new Error('DB error'));

    const response = await request(app)
      .get(`/api/notes/${testNoteId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');

    jest.restoreAllMocks();
  });

  it('should return VALIDATION_ERROR for invalid blocks on PATCH', async () => {
    const response = await request(app)
      .patch(`/api/notes/${testNoteId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        blocks: [
          {
            id: 'not-a-uuid',
            type: 'paragraph',
            text: 'text',
          },
        ],
      })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('should return INTERNAL_ERROR when database fails on PATCH note', async () => {
    jest.spyOn(prisma.studyNote, 'update').mockRejectedValueOnce(new Error('DB error'));

    const response = await request(app)
      .patch(`/api/notes/${testNoteId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Updated Title',
      })
      .expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');

    jest.restoreAllMocks();
  });

  it('should return INTERNAL_ERROR when database fails on DELETE note', async () => {
    jest.spyOn(prisma.studyNote, 'update').mockRejectedValueOnce(new Error('DB error'));

    const response = await request(app)
      .delete(`/api/notes/${testNoteId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');

    jest.restoreAllMocks();
  });
});
