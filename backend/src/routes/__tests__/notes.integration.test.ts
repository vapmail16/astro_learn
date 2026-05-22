import request from 'supertest';
import { createApp } from '../../app';
import { prisma } from '../../db/client';
import { config } from '../../config/env';

describe('Notes Integration', () => {
  const app = createApp();
  let learnerToken: string;
  let adminToken: string;
  let testTopicId: string;

  const originalBootstrapEnabled = config.adminBootstrap.enabled;
  const originalBootstrapSecret = config.adminBootstrap.secret;

  beforeAll(async () => {
    await prisma.$connect();

    // Register learner
    await request(app)
      .post('/api/auth/register')
      .send({
        email: 'test-notes-learner@example.com',
        password: 'SecurePassword123!',
      });
    learnerToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-notes-learner@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;

    // Register admin
    config.adminBootstrap.enabled = true;
    config.adminBootstrap.secret = 'notes-test-secret';

    await request(app)
      .post('/api/auth/register-admin')
      .send({
        email: 'test-notes-admin@example.com',
        password: 'SecurePassword123!',
        bootstrapSecret: 'notes-test-secret',
      });

    adminToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-notes-admin@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;

    // Create a test topic
    const topicResponse = await request(app)
      .post('/api/topics')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Test Topic for Notes' });
    testTopicId = topicResponse.body.topic.id;
  });

  afterAll(async () => {
    config.adminBootstrap.enabled = originalBootstrapEnabled;
    config.adminBootstrap.secret = originalBootstrapSecret;

    await prisma.user.deleteMany({
      where: {
        email: {
          contains: 'test-notes',
        },
      },
    });
    await prisma.$disconnect();
  });

  describe('POST /api/topics/:topicId/notes', () => {
    it('should create note with blocks as admin', async () => {
      const response = await request(app)
        .post(`/api/topics/${testTopicId}/notes`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Introduction to Houses',
          blocks: [
            {
              id: '00000000-0000-0000-0000-000000000001',
              type: 'paragraph',
              text: 'The 12 houses represent different areas of life.',
            },
          ],
          sortOrder: 1,
        })
        .expect(201);

      expect(response.body).toHaveProperty('note');
      expect(response.body.note).toMatchObject({
        title: 'Introduction to Houses',
        sortOrder: 1,
      });
      expect(response.body.note).toHaveProperty('id');
      expect(response.body.note.blocks).toEqual([
        {
          id: '00000000-0000-0000-0000-000000000001',
          type: 'paragraph',
          text: 'The 12 houses represent different areas of life.',
        },
      ]);
    });

    it('should return 403 FORBIDDEN_ROLE for learner', async () => {
      const response = await request(app)
        .post(`/api/topics/${testTopicId}/notes`)
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({
          title: 'Forbidden Note',
          blocks: [],
        })
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN_ROLE');
    });

    it('should return 400 VALIDATION_ERROR for missing title', async () => {
      const response = await request(app)
        .post(`/api/topics/${testTopicId}/notes`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          blocks: [],
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 404 for non-existent topic', async () => {
      const response = await request(app)
        .post('/api/topics/00000000-0000-0000-0000-000000000000/notes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Orphan Note',
          blocks: [],
        })
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('GET /api/topics/:topicId/notes', () => {
    beforeAll(async () => {
      await request(app)
        .post(`/api/topics/${testTopicId}/notes`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Test Note for Listing',
          blocks: [],
          sortOrder: 2,
        });
    });

    it('should return note summaries for admin', async () => {
      const response = await request(app)
        .get(`/api/topics/${testTopicId}/notes`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('notes');
      expect(Array.isArray(response.body.notes)).toBe(true);
      expect(response.body.notes.length).toBeGreaterThanOrEqual(1);
      expect(response.body.notes[0]).toHaveProperty('id');
      expect(response.body.notes[0]).toHaveProperty('title');
      expect(response.body.notes[0]).toHaveProperty('sortOrder');
    });

    it('should return note summaries for learner', async () => {
      const response = await request(app)
        .get(`/api/topics/${testTopicId}/notes`)
        .set('Authorization', `Bearer ${learnerToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('notes');
      expect(Array.isArray(response.body.notes)).toBe(true);
      expect(response.body.notes.length).toBeGreaterThanOrEqual(1);
      expect(response.body.notes[0]).toHaveProperty('id');
      expect(response.body.notes[0]).toHaveProperty('title');
      expect(response.body.notes[0]).toHaveProperty('sortOrder');
    });
  });

  describe('GET /api/notes/:noteId', () => {
    let noteId: string;

    beforeAll(async () => {
      const noteResponse = await request(app)
        .post(`/api/topics/${testTopicId}/notes`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Detailed Note',
          blocks: [
            {
              id: '00000000-0000-0000-0000-000000000002',
              type: 'paragraph',
              text: 'Detailed content here.',
            },
          ],
        });
      noteId = noteResponse.body.note.id;
    });

    it('should return full note with blocks for admin', async () => {
      const response = await request(app)
        .get(`/api/notes/${noteId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('note');
      expect(response.body.note).toMatchObject({
        id: noteId,
        title: 'Detailed Note',
      });
      expect(response.body.note.blocks).toEqual([
        {
          id: '00000000-0000-0000-0000-000000000002',
          type: 'paragraph',
          text: 'Detailed content here.',
        },
      ]);
    });

    it('should return full note with blocks for learner', async () => {
      const response = await request(app)
        .get(`/api/notes/${noteId}`)
        .set('Authorization', `Bearer ${learnerToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('note');
      expect(response.body.note).toMatchObject({
        id: noteId,
        title: 'Detailed Note',
      });
      expect(response.body.note.blocks).toEqual([
        {
          id: '00000000-0000-0000-0000-000000000002',
          type: 'paragraph',
          text: 'Detailed content here.',
        },
      ]);
    });

    it('should return 404 for non-existent note', async () => {
      const response = await request(app)
        .get('/api/notes/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PATCH /api/notes/:noteId', () => {
    let noteId: string;

    beforeAll(async () => {
      const noteResponse = await request(app)
        .post(`/api/topics/${testTopicId}/notes`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Note to Update',
          blocks: [
            {
              id: '00000000-0000-0000-0000-000000000003',
              type: 'paragraph',
              text: 'Original text.',
            },
          ],
        });
      noteId = noteResponse.body.note.id;
    });

    it('should update note as admin', async () => {
      const response = await request(app)
        .patch(`/api/notes/${noteId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Updated Note Title',
          blocks: [
            {
              id: '00000000-0000-0000-0000-000000000004',
              type: 'paragraph',
              text: 'Updated text.',
            },
          ],
        })
        .expect(200);

      expect(response.body.note).toMatchObject({
        id: noteId,
        title: 'Updated Note Title',
      });
      expect(response.body.note.blocks[0].text).toBe('Updated text.');
    });

    it('should return 403 FORBIDDEN_ROLE for learner', async () => {
      const response = await request(app)
        .patch(`/api/notes/${noteId}`)
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({
          title: 'Forbidden Update',
        })
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN_ROLE');
    });

    it('should return 404 for non-existent note', async () => {
      const response = await request(app)
        .patch('/api/notes/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Ghost Update',
        })
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('DELETE /api/notes/:noteId', () => {
    let noteId: string;

    beforeEach(async () => {
      const noteResponse = await request(app)
        .post(`/api/topics/${testTopicId}/notes`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Note to Delete',
          blocks: [],
        });
      noteId = noteResponse.body.note.id;
    });

    it('should soft-delete note as admin', async () => {
      await request(app)
        .delete(`/api/notes/${noteId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(204);

      // Verify soft-deleted
      const noteInDb = await prisma.studyNote.findUnique({
        where: { id: noteId },
      });
      expect(noteInDb?.deletedAt).not.toBeNull();
    });

    it('should return 403 FORBIDDEN_ROLE for learner', async () => {
      const response = await request(app)
        .delete(`/api/notes/${noteId}`)
        .set('Authorization', `Bearer ${learnerToken}`)
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN_ROLE');
    });

    it('should return 404 for non-existent note', async () => {
      const response = await request(app)
        .delete('/api/notes/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });
});
