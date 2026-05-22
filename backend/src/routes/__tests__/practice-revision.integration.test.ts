import request from 'supertest';
import { createApp } from '../../app';
import { prisma } from '../../db/client';
import { randomUUID } from 'crypto';

const app = createApp();

describe('Practice Revision Mode Integration', () => {
  let adminToken: string;
  let learnerToken: string;
  let topicId: string;
  let noteId: string;
  let mcqIds: string[] = [];

  beforeAll(async () => {
    // Clean up any existing test data
    await prisma.userMainAttempt.deleteMany({
      where: {
        user: {
          email: {
            in: ['test-revision-admin@example.com', 'test-revision-learner@example.com'],
          },
        },
      },
    });

    await prisma.userMcqCycle.deleteMany({
      where: {
        user: {
          email: {
            in: ['test-revision-admin@example.com', 'test-revision-learner@example.com'],
          },
        },
      },
    });

    await prisma.user.deleteMany({
      where: {
        email: {
          in: ['test-revision-admin@example.com', 'test-revision-learner@example.com'],
        },
      },
    });

    await prisma.mcqQuestion.deleteMany({
      where: { note: { title: 'Revision Test Note' } },
    });

    await prisma.studyNote.deleteMany({
      where: { title: 'Revision Test Note' },
    });

    await prisma.topic.deleteMany({
      where: { name: 'Revision Test Topic' },
    });

    // Create admin user
    await request(app).post('/api/auth/register').send({
      email: 'test-revision-admin@example.com',
      password: 'AdminPass123!',
    });

    // Promote admin
    await prisma.user.update({
      where: { email: 'test-revision-admin@example.com' },
      data: { role: 'ADMIN' },
    });

    // Login as admin
    const adminLoginRes = await request(app).post('/api/auth/login').send({
      email: 'test-revision-admin@example.com',
      password: 'AdminPass123!',
    });
    adminToken = adminLoginRes.body.accessToken;

    // Create learner user
    await request(app).post('/api/auth/register').send({
      email: 'test-revision-learner@example.com',
      password: 'LearnerPass123!',
    });

    // Login as learner
    const learnerLoginRes = await request(app).post('/api/auth/login').send({
      email: 'test-revision-learner@example.com',
      password: 'LearnerPass123!',
    });
    learnerToken = learnerLoginRes.body.accessToken;

    // Create topic
    const topicRes = await request(app)
      .post('/api/topics')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Revision Test Topic' });

    topicId = topicRes.body.topic.id;

    // Create note
    const noteRes = await request(app)
      .post('/api/topics/' + topicId + '/notes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Revision Test Note',
        blocks: [],
      });

    noteId = noteRes.body.note.id;

    // Create 3 published MCQs
    for (let i = 0; i < 3; i++) {
      const mcqRes = await request(app)
        .post(`/api/notes/${noteId}/mcqs`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          stem: `Revision question ${i + 1}?`,
          options: ['A', 'B', 'C', 'D'],
          correctIndex: i % 4,
          explanation: `Explanation ${i + 1}`,
          status: 'published',
        });

      mcqIds.push(mcqRes.body.mcq.id);
    }
  });

  afterAll(async () => {
    // Clean up
    await prisma.userMainAttempt.deleteMany({
      where: {
        user: {
          email: {
            in: ['test-revision-admin@example.com', 'test-revision-learner@example.com'],
          },
        },
      },
    });

    await prisma.userMcqCycle.deleteMany({
      where: {
        user: {
          email: {
            in: ['test-revision-admin@example.com', 'test-revision-learner@example.com'],
          },
        },
      },
    });

    await prisma.user.deleteMany({
      where: {
        email: {
          in: ['test-revision-admin@example.com', 'test-revision-learner@example.com'],
        },
      },
    });

    await prisma.mcqQuestion.deleteMany({
      where: { note: { title: 'Revision Test Note' } },
    });

    await prisma.studyNote.deleteMany({
      where: { title: 'Revision Test Note' },
    });

    await prisma.topic.deleteMany({
      where: { name: 'Revision Test Topic' },
    });

    await prisma.$disconnect();
  });

  describe('POST /api/practice/revision/next', () => {
    it('should return 401 without auth token', async () => {
      const res = await request(app)
        .post('/api/practice/revision/next')
        .send({ topicId });

      expect(res.status).toBe(401);
    });

    it('should return 400 for invalid topicId (non-UUID)', async () => {
      const res = await request(app)
        .post('/api/practice/revision/next')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ topicId: 'not-a-uuid' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return empty pool when no Main attempts exist for learner', async () => {
      const res = await request(app)
        .post('/api/practice/revision/next')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ topicId });

      expect(res.status).toBe(200);
      expect(res.body.question).toBeNull();
      expect(res.body.poolStats.eligible).toBe(0);
    });

    it('should return question from revision pool after Main attempts', async () => {
      // First, do a Main practice cycle and submit an answer
      const startRes = await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ scope: { topicId } });

      expect(startRes.status).toBe(200);
      const cycleId = startRes.body.cycle.id;
      const firstQuestion = startRes.body.nextQuestion;

      // Submit the first question
      const submitRes = await request(app)
        .post('/api/practice/main/submit')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({
          cycleId,
          questionId: firstQuestion.id,
          chosenIndex: 0,
          clientAttemptId: randomUUID(),
        });

      expect(submitRes.status).toBe(200);

      // Now try revision - should have 1 eligible question
      const revisionRes = await request(app)
        .post('/api/practice/revision/next')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ topicId });

      expect(revisionRes.status).toBe(200);
      expect(revisionRes.body.question).not.toBeNull();
      expect(revisionRes.body.question.id).toBe(firstQuestion.id);
      expect(revisionRes.body.poolStats.eligible).toBe(1);

      // Verify McqPayload shape (no solution leakage)
      expect(revisionRes.body.question).toHaveProperty('id');
      expect(revisionRes.body.question).toHaveProperty('noteId');
      expect(revisionRes.body.question).toHaveProperty('stem');
      expect(revisionRes.body.question).toHaveProperty('options');
      expect(revisionRes.body.question).toHaveProperty('shuffleSeed');
      expect(revisionRes.body.question).toHaveProperty('noteTitle');
      expect(revisionRes.body.question).toHaveProperty('topicName');
      expect(revisionRes.body.question).toHaveProperty('notePreview');
      expect(revisionRes.body.question).not.toHaveProperty('correctIndex');
      expect(revisionRes.body.question).not.toHaveProperty('explanation');
    });

    it('should include all attempted questions in revision pool', async () => {
      // Submit remaining questions in the cycle
      const startRes = await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ scope: { topicId } });

      const cycleId = startRes.body.cycle.id;

      // Submit second question
      let nextQuestion = startRes.body.nextQuestion;
      if (nextQuestion) {
        await request(app)
          .post('/api/practice/main/submit')
          .set('Authorization', `Bearer ${learnerToken}`)
          .send({
            cycleId,
            questionId: nextQuestion.id,
            chosenIndex: 1,
            clientAttemptId: randomUUID(),
          });
      }

      // Submit third question
      const thirdStartRes = await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ scope: { topicId } });

      nextQuestion = thirdStartRes.body.nextQuestion;
      if (nextQuestion) {
        await request(app)
          .post('/api/practice/main/submit')
          .set('Authorization', `Bearer ${learnerToken}`)
          .send({
            cycleId,
            questionId: nextQuestion.id,
            chosenIndex: 2,
            clientAttemptId: randomUUID(),
          });
      }

      // Now revision pool should have 3 questions
      const revisionRes = await request(app)
        .post('/api/practice/revision/next')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ topicId });

      expect(revisionRes.status).toBe(200);
      expect(revisionRes.body.question).not.toBeNull();
      expect(revisionRes.body.poolStats.eligible).toBe(3);
      expect(mcqIds).toContain(revisionRes.body.question.id);
    });

    it('should work for admin users as well', async () => {
      // Admin submits a Main attempt
      const startRes = await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ scope: { topicId } });

      const cycleId = startRes.body.cycle.id;
      const firstQuestion = startRes.body.nextQuestion;

      await request(app)
        .post('/api/practice/main/submit')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          cycleId,
          questionId: firstQuestion.id,
          chosenIndex: 0,
          clientAttemptId: randomUUID(),
        });

      // Admin can access revision
      const revisionRes = await request(app)
        .post('/api/practice/revision/next')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ topicId });

      expect(revisionRes.status).toBe(200);
      expect(revisionRes.body.question).not.toBeNull();
      expect(revisionRes.body.poolStats.eligible).toBeGreaterThanOrEqual(1);
    });

    it('should support "all topics" scope when topicId is omitted', async () => {
      const revisionRes = await request(app)
        .post('/api/practice/revision/next')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({});

      expect(revisionRes.status).toBe(200);
      // Should include questions from all topics the learner has attempted
      expect(revisionRes.body.poolStats.eligible).toBeGreaterThanOrEqual(3);
    });

    it('should allow repeats - same question can be served multiple times', async () => {
      const firstCall = await request(app)
        .post('/api/practice/revision/next')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ topicId });

      const secondCall = await request(app)
        .post('/api/practice/revision/next')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ topicId });

      expect(firstCall.status).toBe(200);
      expect(secondCall.status).toBe(200);
      expect(firstCall.body.question).not.toBeNull();
      expect(secondCall.body.question).not.toBeNull();
      // Both should be valid questions from the pool
      expect(mcqIds).toContain(firstCall.body.question.id);
      expect(mcqIds).toContain(secondCall.body.question.id);
    });

    it('should exclude draft and unpublished questions from revision pool', async () => {
      // Create a draft MCQ and submit it in Main (should not appear in revision)
      const draftMcqRes = await request(app)
        .post(`/api/notes/${noteId}/mcqs`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          stem: 'Draft revision question?',
          options: ['A', 'B', 'C', 'D'],
          correctIndex: 0,
          explanation: 'Draft explanation',
          status: 'draft',
        });

      const draftMcqId = draftMcqRes.body.id;

      // Now unpublish one of the published MCQs
      await request(app)
        .patch(`/api/mcqs/${mcqIds[0]}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'draft' });

      // Revision should still only return published questions
      const revisionRes = await request(app)
        .post('/api/practice/revision/next')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ topicId });

      expect(revisionRes.status).toBe(200);

      // Should not return the unpublished question or draft question
      if (revisionRes.body.question) {
        expect(revisionRes.body.question.id).not.toBe(mcqIds[0]);
        expect(revisionRes.body.question.id).not.toBe(draftMcqId);
      }

      // Restore published status
      await request(app)
        .patch(`/api/mcqs/${mcqIds[0]}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'published' });
    });

    it('should exclude soft-deleted questions from revision pool', async () => {
      // Soft-delete one MCQ
      await request(app)
        .delete(`/api/mcqs/${mcqIds[1]}`)
        .set('Authorization', `Bearer ${adminToken}`);

      const revisionRes = await request(app)
        .post('/api/practice/revision/next')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ topicId });

      expect(revisionRes.status).toBe(200);

      // Should not return the soft-deleted question
      if (revisionRes.body.question) {
        expect(revisionRes.body.question.id).not.toBe(mcqIds[1]);
      }
    });
  });

  describe('POST /api/practice/revision/submit', () => {
    it('returns correct/incorrect details for a revision question', async () => {
      const revisionRes = await request(app)
        .post('/api/practice/revision/next')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ topicId });
      expect(revisionRes.status).toBe(200);
      expect(revisionRes.body.question).toBeTruthy();

      const submitRes = await request(app)
        .post('/api/practice/revision/submit')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({
          questionId: revisionRes.body.question.id,
          chosenIndex: 0,
        });

      expect(submitRes.status).toBe(200);
      expect(submitRes.body).toHaveProperty('correct');
      expect(submitRes.body).toHaveProperty('correctIndex');
    });

    it('returns 404 when learner has never attempted the question', async () => {
      const res = await request(app)
        .post('/api/practice/revision/submit')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({
          questionId: randomUUID(),
          chosenIndex: 1,
        });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('QUESTION_NOT_FOUND');
    });
  });
});
