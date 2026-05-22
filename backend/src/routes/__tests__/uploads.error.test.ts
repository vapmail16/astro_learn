import request from 'supertest';
import { createApp } from '../../app';
import { prisma } from '../../db/client';
import { config } from '../../config/env';
import fs from 'fs';
import path from 'path';

describe('Uploads Error Handling', () => {
  const app = createApp();
  let adminToken: string;

  const originalBootstrapEnabled = config.adminBootstrap.enabled;
  const originalBootstrapSecret = config.adminBootstrap.secret;

  const testImagePath = path.join(__dirname, 'test-error-image.png');

  beforeAll(async () => {
    await prisma.$connect();

    // Create test image
    const pngBuffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
      'base64'
    );
    fs.writeFileSync(testImagePath, pngBuffer);

    config.adminBootstrap.enabled = true;
    config.adminBootstrap.secret = 'uploads-error-secret';

    await request(app)
      .post('/api/auth/register-admin')
      .send({
        email: 'test-uploads-error-admin@example.com',
        password: 'SecurePassword123!',
        bootstrapSecret: 'uploads-error-secret',
      });

    adminToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-uploads-error-admin@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;
  });

  afterAll(async () => {
    config.adminBootstrap.enabled = originalBootstrapEnabled;
    config.adminBootstrap.secret = originalBootstrapSecret;

    if (fs.existsSync(testImagePath)) {
      fs.unlinkSync(testImagePath);
    }

    await prisma.user.deleteMany({
      where: {
        email: {
          contains: 'test-uploads-error',
        },
      },
    });
    await prisma.$disconnect();
  });

  it('should return INTERNAL_ERROR when database fails on upload', async () => {
    jest.spyOn(prisma.upload, 'create').mockRejectedValueOnce(new Error('DB error'));

    const response = await request(app)
      .post('/api/uploads')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', testImagePath)
      .expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');

    jest.restoreAllMocks();
  });

  it('should return INTERNAL_ERROR when database fails on file download', async () => {
    // First upload a file
    const uploadRes = await request(app)
      .post('/api/uploads')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', testImagePath);
    const uploadId = uploadRes.body.upload.id;

    // Mock findUnique to fail
    jest.spyOn(prisma.upload, 'findUnique').mockRejectedValueOnce(new Error('DB error'));

    const response = await request(app)
      .get(`/api/uploads/${uploadId}/file`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');

    jest.restoreAllMocks();
  });

  it('should return 404 when file missing from disk', async () => {
    // Create upload record manually with non-existent file
    const upload = await prisma.upload.create({
      data: {
        ownerUserId: (await prisma.user.findFirst({
          where: { email: 'test-uploads-error-admin@example.com' },
        }))!.id,
        storageKey: 'non-existent-file.png',
        mimeType: 'image/png',
        byteSize: 100,
      },
    });

    const response = await request(app)
      .get(`/api/uploads/${upload.id}/file`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
