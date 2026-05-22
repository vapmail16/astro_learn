import request from 'supertest';
import { createApp } from '../../app';
import { prisma } from '../../db/client';
import { config } from '../../config/env';
import fs from 'fs';
import path from 'path';

describe('Uploads Integration', () => {
  const app = createApp();
  let learnerToken: string;
  let adminAToken: string;
  let adminBToken: string;
  let testTopicId: string;

  const originalBootstrapEnabled = config.adminBootstrap.enabled;
  const originalBootstrapSecret = config.adminBootstrap.secret;

  // Create a test image file
  const testImagePath = path.join(__dirname, 'test-image.png');

  beforeAll(async () => {
    await prisma.$connect();

    // Create a simple 1x1 PNG for testing
    const pngBuffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
      'base64'
    );
    fs.writeFileSync(testImagePath, pngBuffer);

    // Register learner
    await request(app)
      .post('/api/auth/register')
      .send({
        email: 'test-uploads-learner@example.com',
        password: 'SecurePassword123!',
      });
    learnerToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-uploads-learner@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;

    // Register admin A
    config.adminBootstrap.enabled = true;
    config.adminBootstrap.secret = 'uploads-test-secret';

    await request(app)
      .post('/api/auth/register-admin')
      .send({
        email: 'test-uploads-adminA@example.com',
        password: 'SecurePassword123!',
        bootstrapSecret: 'uploads-test-secret',
      });

    adminAToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-uploads-adminA@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;

    // Register admin B
    await request(app)
      .post('/api/auth/register-admin')
      .send({
        email: 'test-uploads-adminB@example.com',
        password: 'SecurePassword123!',
        bootstrapSecret: 'uploads-test-secret',
      });

    adminBToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-uploads-adminB@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;

    // Create a test topic
    const topicResponse = await request(app)
      .post('/api/topics')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ name: 'Test Topic for Uploads' });
    testTopicId = topicResponse.body.topic.id;
  });

  afterAll(async () => {
    config.adminBootstrap.enabled = originalBootstrapEnabled;
    config.adminBootstrap.secret = originalBootstrapSecret;

    // Clean up test image
    if (fs.existsSync(testImagePath)) {
      fs.unlinkSync(testImagePath);
    }

    await prisma.user.deleteMany({
      where: {
        email: {
          contains: 'test-uploads',
        },
      },
    });
    await prisma.$disconnect();
  });

  describe('POST /api/uploads', () => {
    it('should upload file as admin', async () => {
      const response = await request(app)
        .post('/api/uploads')
        .set('Authorization', `Bearer ${adminAToken}`)
        .attach('file', testImagePath)
        .expect(201);

      expect(response.body).toHaveProperty('upload');
      expect(response.body.upload).toMatchObject({
        mimeType: 'image/png',
      });
      expect(response.body.upload).toHaveProperty('id');
      expect(response.body.upload).toHaveProperty('byteSize');
      expect(response.body.upload).toHaveProperty('createdAt');
    });

    it('should return 403 FORBIDDEN_ROLE for learner', async () => {
      const response = await request(app)
        .post('/api/uploads')
        .set('Authorization', `Bearer ${learnerToken}`)
        .attach('file', testImagePath)
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN_ROLE');
    });

    it('should return 400 when no file provided', async () => {
      const response = await request(app)
        .post('/api/uploads')
        .set('Authorization', `Bearer ${adminAToken}`)
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 401 without token', async () => {
      const response = await request(app)
        .post('/api/uploads')
        .attach('file', testImagePath)
        .expect(401);

      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('GET /api/uploads/:uploadId/file - Option A corpus-linked access', () => {
    let adminAOwnUploadId: string;
    let adminAOrphanUploadId: string;
    let noteWithImageId: string;

    beforeAll(async () => {
      // Admin A uploads an image
      const uploadRes = await request(app)
        .post('/api/uploads')
        .set('Authorization', `Bearer ${adminAToken}`)
        .attach('file', testImagePath);
      adminAOwnUploadId = uploadRes.body.upload.id;

      // Admin A uploads another image (orphan)
      const orphanUploadRes = await request(app)
        .post('/api/uploads')
        .set('Authorization', `Bearer ${adminAToken}`)
        .attach('file', testImagePath);
      adminAOrphanUploadId = orphanUploadRes.body.upload.id;

      // Admin A creates a note with the first image in blocks
      const noteRes = await request(app)
        .post(`/api/topics/${testTopicId}/notes`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          title: 'Note with Image',
          blocks: [
            {
              id: '00000000-0000-0000-0000-000000000010',
              type: 'image',
              uploadId: adminAOwnUploadId,
              caption: 'Test image',
            },
          ],
        });
      noteWithImageId = noteRes.body.note.id;
    });

    it('should allow admin A to read their own upload', async () => {
      await request(app)
        .get(`/api/uploads/${adminAOwnUploadId}/file`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .expect(200)
        .expect('Content-Type', /image/);
    });

    it('should allow admin B to read Admin A upload when referenced in corpus', async () => {
      await request(app)
        .get(`/api/uploads/${adminAOwnUploadId}/file`)
        .set('Authorization', `Bearer ${adminBToken}`)
        .expect(200)
        .expect('Content-Type', /image/);
    });

    it('should return 403 for admin B trying to read orphan upload from admin A', async () => {
      const response = await request(app)
        .get(`/api/uploads/${adminAOrphanUploadId}/file`)
        .set('Authorization', `Bearer ${adminBToken}`)
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN');
    });

    it('should allow learner to read corpus-linked upload', async () => {
      await request(app)
        .get(`/api/uploads/${adminAOwnUploadId}/file`)
        .set('Authorization', `Bearer ${learnerToken}`)
        .expect(200)
        .expect('Content-Type', /image/);
    });

    it('should return 403 FORBIDDEN for learner on orphan upload', async () => {
      const response = await request(app)
        .get(`/api/uploads/${adminAOrphanUploadId}/file`)
        .set('Authorization', `Bearer ${learnerToken}`)
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN');
    });

    it('should return 404 for non-existent upload', async () => {
      const response = await request(app)
        .get('/api/uploads/00000000-0000-0000-0000-000000000000/file')
        .set('Authorization', `Bearer ${adminAToken}`)
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 403 when note is soft-deleted', async () => {
      // Soft-delete the note
      await request(app)
        .delete(`/api/notes/${noteWithImageId}`)
        .set('Authorization', `Bearer ${adminAToken}`);

      // Admin B should no longer be able to access the upload
      const response = await request(app)
        .get(`/api/uploads/${adminAOwnUploadId}/file`)
        .set('Authorization', `Bearer ${adminBToken}`)
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN');
    });
  });
});
