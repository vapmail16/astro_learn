import { randomUUID } from 'crypto';
import request from 'supertest';
import { createApp } from '../../app';
import { prisma } from '../../db/client';
import { config } from '../../config/env';

describe('Practice Main Mode Integration', () => {
  const app = createApp();
  let adminToken: string;
  let learnerToken: string;
  let topicId: string;
  let noteId: string;
  let mcq1Id: string;
  let mcq2Id: string;
  let mcq3Id: string;

  const originalBootstrapEnabled = config.adminBootstrap.enabled;
  const originalBootstrapSecret = config.adminBootstrap.secret;

  beforeAll(async () => {
    await prisma.$connect();

    config.adminBootstrap.enabled = true;
    config.adminBootstrap.secret = 'practice-main-secret';

    // Create admin
    await request(app)
      .post('/api/auth/register-admin')
      .send({
        email: 'test-practice-main-admin@example.com',
        password: 'SecurePassword123!',
        bootstrapSecret: 'practice-main-secret',
      });

    adminToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-practice-main-admin@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;

    // Create learner
    await request(app)
      .post('/api/auth/register')
      .send({
        email: 'test-practice-main-learner@example.com',
        password: 'SecurePassword123!',
      });

    learnerToken = (await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-practice-main-learner@example.com',
        password: 'SecurePassword123!',
      })).body.accessToken;

    // Create topic
    const topicResponse = await request(app)
      .post('/api/topics')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Practice Topic' });
    topicId = topicResponse.body.topic.id;

    // Create note
    const noteResponse = await request(app)
      .post(`/api/topics/${topicId}/notes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Practice Note',
        blocks: [],
      });
    noteId = noteResponse.body.note.id;

    // Create 3 published MCQs
    const mcq1Response = await request(app)
      .post(`/api/notes/${noteId}/mcqs`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        stem: 'Question 1',
        options: ['A1', 'B1', 'C1', 'D1'],
        correctIndex: 0,
        status: 'published',
      });
    mcq1Id = mcq1Response.body.mcq.id;

    const mcq2Response = await request(app)
      .post(`/api/notes/${noteId}/mcqs`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        stem: 'Question 2',
        options: ['A2', 'B2', 'C2', 'D2'],
        correctIndex: 1,
        status: 'published',
      });
    mcq2Id = mcq2Response.body.mcq.id;

    const mcq3Response = await request(app)
      .post(`/api/notes/${noteId}/mcqs`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        stem: 'Question 3',
        options: ['A3', 'B3', 'C3', 'D3'],
        correctIndex: 2,
        status: 'published',
      });
    mcq3Id = mcq3Response.body.mcq.id;
  });

  afterAll(async () => {
    config.adminBootstrap.enabled = originalBootstrapEnabled;
    config.adminBootstrap.secret = originalBootstrapSecret;

    await prisma.user.deleteMany({
      where: {
        email: {
          contains: 'test-practice-main',
        },
      },
    });
    await prisma.$disconnect();
  });

  describe('POST /api/practice/main/start-or-resume', () => {
    it('should return 401 without auth token', async () => {
      await request(app)
        .post('/api/practice/main/start-or-resume')
        .send({ scope: {} })
        .expect(401);
    });

    it('should return 400 for invalid scope (non-UUID topicId)', async () => {
      await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ scope: { topicId: 'invalid-uuid' } })
        .expect(400);
    });

    it('should return 400 when forceNewCycle is not a boolean', async () => {
      await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ scope: {}, forceNewCycle: 'yes' })
        .expect(400);
    });

    it('should return 409 EMPTY_POOL when no published MCQs exist', async () => {
      // Create new topic with no MCQs
      const emptyTopicResponse = await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Empty Topic' });
      const emptyTopicId = emptyTopicResponse.body.topic.id;

      const response = await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ scope: { topicId: emptyTopicId } })
        .expect(409);

      expect(response.body.error.code).toBe('EMPTY_POOL');
    });

    it('should create new cycle and return first question for learner', async () => {
      const response = await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ scope: { topicId } })
        .expect(200);

      expect(response.body).toHaveProperty('scopeKey');
      expect(response.body.scopeKey).toContain('topic:');
      expect(response.body.scopeKey).toContain('learner:');

      expect(response.body).toHaveProperty('cycle');
      expect(response.body.cycle).toMatchObject({
        eligibleCount: 3,
        nextIndex: 0,
        cycleOrdinal: 1,
      });
      expect(response.body.cycle).toHaveProperty('id');
      expect(response.body.cycle).toHaveProperty('createdAt');

      expect(response.body).toHaveProperty('nextQuestion');
      expect(response.body.nextQuestion).toHaveProperty('id');
      expect(response.body.nextQuestion).toHaveProperty('stem');
      expect(response.body.nextQuestion).toHaveProperty('options');
      expect(response.body.nextQuestion.options).toHaveLength(4);
      expect(response.body.nextQuestion).toHaveProperty('noteId', noteId);
      expect(response.body.nextQuestion).toHaveProperty('shuffleSeed', null);
      expect(response.body.nextQuestion).toMatchObject({
        noteTitle: 'Practice Note',
        topicName: 'Practice Topic',
        notePreview: null,
      });
      // Should NOT expose solution fields
      expect(response.body.nextQuestion).not.toHaveProperty('correctIndex');
      expect(response.body.nextQuestion).not.toHaveProperty('explanation');
      expect(response.body.nextQuestion).not.toHaveProperty('status');

      expect(response.body).toHaveProperty('state', 'IN_PROGRESS');
    });

    it('should resume existing cycle without advancing cursor', async () => {
      // Call start-or-resume again
      const response1 = await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ scope: { topicId } })
        .expect(200);

      const firstCycleId = response1.body.cycle.id;
      const firstQuestionId = response1.body.nextQuestion.id;

      // Call again - should return same question
      const response2 = await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ scope: { topicId } })
        .expect(200);

      expect(response2.body.cycle.id).toBe(firstCycleId);
      expect(response2.body.cycle.nextIndex).toBe(0);
      expect(response2.body.nextQuestion.id).toBe(firstQuestionId);
      expect(response2.body.state).toBe('IN_PROGRESS');
    });

    it('should replace cycle when forceNewCycle is true', async () => {
      const before = await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ scope: { topicId } })
        .expect(200);

      const oldCycleId = before.body.cycle.id;

      const after = await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ scope: { topicId }, forceNewCycle: true })
        .expect(200);

      expect(after.body.cycle.id).not.toBe(oldCycleId);
      expect(after.body.cycle.eligibleCount).toBe(3);
      expect(after.body.cycle.nextIndex).toBe(0);
      expect(after.body.state).toBe('IN_PROGRESS');
    });

    it('should skip draft MCQs at cursor when resuming', async () => {
      await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ scope: { topicId }, forceNewCycle: true })
        .expect(200);

      const r1 = await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ scope: { topicId } })
        .expect(200);

      const firstId = r1.body.nextQuestion.id;

      await request(app)
        .patch(`/api/mcqs/${firstId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'draft' })
        .expect(200);

      try {
        const r2 = await request(app)
          .post('/api/practice/main/start-or-resume')
          .set('Authorization', `Bearer ${learnerToken}`)
          .send({ scope: { topicId } })
          .expect(200);

        expect(r2.body.state).toBe('IN_PROGRESS');
        expect(r2.body.nextQuestion).not.toBeNull();
        expect(r2.body.nextQuestion.id).not.toBe(firstId);
      } finally {
        await request(app)
          .patch(`/api/mcqs/${firstId}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ status: 'published' })
          .expect(200);
      }
    });

    it('should work for admin users as well', async () => {
      const response = await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ scope: { topicId } })
        .expect(200);

      expect(response.body).toHaveProperty('cycle');
      expect(response.body).toHaveProperty('nextQuestion');
      expect(response.body.state).toBe('IN_PROGRESS');
    });

    it('should support "all topics" scope when topicId is omitted', async () => {
      const response = await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ scope: {} })
        .expect(200);

      expect(response.body).toHaveProperty('scopeKey');
      expect(response.body.scopeKey).toContain('topic:null');
      expect(response.body.cycle.eligibleCount).toBeGreaterThanOrEqual(3);
      expect(response.body).toHaveProperty('nextQuestion');
      expect(response.body.state).toBe('IN_PROGRESS');
    });
  });

  describe('POST /api/practice/main/submit', () => {
    async function startFreshCycle() {
      // Clean up previous cycles for fresh state
      await prisma.userMainAttempt.deleteMany({
        where: {
          user: {
            email: 'test-practice-main-learner@example.com',
          },
        },
      });
      await prisma.userMcqCycle.deleteMany({
        where: {
          user: {
            email: 'test-practice-main-learner@example.com',
          },
        },
      });

      // Start new cycle
      const startResponse = await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ scope: { topicId } })
        .expect(200);

      expect(startResponse.body.cycle).toBeDefined();
      expect(startResponse.body.nextQuestion).toBeDefined();

      return {
        cycleId: startResponse.body.cycle.id,
        questionId: startResponse.body.nextQuestion.id,
      };
    }

    it('should return 401 without auth token', async () => {
      const { cycleId, questionId } = await startFreshCycle();

      await request(app)
        .post('/api/practice/main/submit')
        .send({
          cycleId,
          questionId,
          chosenIndex: 0,
          clientAttemptId: '123e4567-e89b-12d3-a456-426614174000',
        })
        .expect(401);
    });

    it('should return 400 for invalid request body', async () => {
      const { questionId } = await startFreshCycle();

      await request(app)
        .post('/api/practice/main/submit')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({
          cycleId: 'invalid-uuid',
          questionId,
          chosenIndex: 0,
          clientAttemptId: '123e4567-e89b-12d3-a456-426614174000',
        })
        .expect(400);
    });

    it('should return 400 for chosenIndex out of range', async () => {
      const { cycleId, questionId } = await startFreshCycle();

      await request(app)
        .post('/api/practice/main/submit')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({
          cycleId,
          questionId,
          chosenIndex: 4,
          clientAttemptId: '123e4567-e89b-12d3-a456-426614174000',
        })
        .expect(400);
    });

    it('should return 409 SCOPE_MISMATCH if questionId does not match cursor', async () => {
      const { cycleId, questionId } = await startFreshCycle();

      // Get the question IDs
      const allMcqs = [mcq1Id, mcq2Id, mcq3Id];
      const wrongQuestionId = allMcqs.find((id) => id !== questionId);

      const response = await request(app)
        .post('/api/practice/main/submit')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({
          cycleId,
          questionId: wrongQuestionId,
          chosenIndex: 0,
          clientAttemptId: '123e4567-e89b-12d3-a456-426614174000',
        })
        .expect(409);

      expect(response.body.error.code).toBe('SCOPE_MISMATCH');
    });

    it('should record correct answer and advance cursor', async () => {
      const { cycleId, questionId } = await startFreshCycle();

      // Find correct index for this question
      const mcqData = await prisma.mcqQuestion.findUnique({
        where: { id: questionId },
        select: { correctIndex: true },
      });
      const correctIndex = mcqData!.correctIndex;

      const response = await request(app)
        .post('/api/practice/main/submit')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({
          cycleId,
          questionId,
          chosenIndex: correctIndex,
          clientAttemptId: '123e4567-e89b-12d3-a456-426614174000',
        })
        .expect(200);

      expect(response.body).toMatchObject({
        correct: true,
        correctIndex: correctIndex,
      });
      expect(response.body.cycle.nextIndex).toBe(1);
      expect(response.body.cycle.remaining).toBe(2);
      expect(response.body).toHaveProperty('nextQuestion');
      expect(response.body.nextQuestion.id).not.toBe(questionId);
      expect(response.body.state).toBe('IN_PROGRESS');
    });

    it('should record incorrect answer and advance cursor', async () => {
      const { cycleId, questionId } = await startFreshCycle();

      const mcqData = await prisma.mcqQuestion.findUnique({
        where: { id: questionId },
        select: { correctIndex: true },
      });
      const correctIndex = mcqData!.correctIndex;
      const wrongIndex = (correctIndex + 1) % 4;

      const response = await request(app)
        .post('/api/practice/main/submit')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({
          cycleId,
          questionId,
          chosenIndex: wrongIndex,
          clientAttemptId: '223e4567-e89b-12d3-a456-426614174000',
        })
        .expect(200);

      expect(response.body).toMatchObject({
        correct: false,
        correctIndex: correctIndex,
      });
      expect(response.body.cycle.nextIndex).toBe(1);
      expect(response.body.cycle.remaining).toBe(2);
      expect(response.body).toHaveProperty('nextQuestion');
      expect(response.body.state).toBe('IN_PROGRESS');
    });

    it('should skip draft MCQs when advancing after submit', async () => {
      const { cycleId, questionId } = await startFreshCycle();

      const row = await prisma.userMcqCycle.findUnique({
        where: { id: cycleId },
        select: { orderedIds: true },
      });
      const secondId = row!.orderedIds[1];

      await request(app)
        .patch(`/api/mcqs/${secondId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'draft' })
        .expect(200);

      try {
        const mcqData = await prisma.mcqQuestion.findUnique({
          where: { id: questionId },
          select: { correctIndex: true },
        });

        const response = await request(app)
          .post('/api/practice/main/submit')
          .set('Authorization', `Bearer ${learnerToken}`)
          .send({
            cycleId,
            questionId,
            chosenIndex: mcqData!.correctIndex,
            clientAttemptId: randomUUID(),
          })
          .expect(200);

        expect(response.body.state).toBe('IN_PROGRESS');
        expect(response.body.nextQuestion).not.toBeNull();
        expect(response.body.nextQuestion!.id).not.toBe(secondId);
        expect(response.body.nextQuestion!.id).toBe(row!.orderedIds[2]);
        expect(response.body.cycle.nextIndex).toBe(2);
        expect(response.body.cycle.remaining).toBe(1);
      } finally {
        await request(app)
          .patch(`/api/mcqs/${secondId}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ status: 'published' })
          .expect(200);
      }
    });

    it('should support submit idempotency (replay same request)', async () => {
      const { cycleId, questionId } = await startFreshCycle();

      const mcqData = await prisma.mcqQuestion.findUnique({
        where: { id: questionId },
        select: { correctIndex: true },
      });
      const correctIndex = mcqData!.correctIndex;

      const submitPayload = {
        cycleId,
        questionId,
        chosenIndex: correctIndex,
        clientAttemptId: '323e4567-e89b-12d3-a456-426614174000',
      };

      // First submit
      const response1 = await request(app)
        .post('/api/practice/main/submit')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send(submitPayload)
        .expect(200);

      // Replay same request
      const response2 = await request(app)
        .post('/api/practice/main/submit')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send(submitPayload)
        .expect(200);

      // Responses should be identical
      expect(response2.body).toMatchObject({
        correct: response1.body.correct,
        correctIndex: response1.body.correctIndex,
      });
      expect(response2.body.cycle.nextIndex).toBe(response1.body.cycle.nextIndex);
    });

    it('should return 404 CYCLE_NOT_FOUND for unknown cycle id', async () => {
      const { questionId } = await startFreshCycle();

      const response = await request(app)
        .post('/api/practice/main/submit')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({
          cycleId: randomUUID(),
          questionId,
          chosenIndex: 0,
          clientAttemptId: randomUUID(),
        })
        .expect(404);

      expect(response.body.error.code).toBe('CYCLE_NOT_FOUND');
    });

    it('should return 404 CYCLE_NOT_FOUND when cycle belongs to another user', async () => {
      const adminStart = await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ scope: { topicId } })
        .expect(200);

      const response = await request(app)
        .post('/api/practice/main/submit')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({
          cycleId: adminStart.body.cycle.id,
          questionId: adminStart.body.nextQuestion.id,
          chosenIndex: 0,
          clientAttemptId: randomUUID(),
        })
        .expect(404);

      expect(response.body.error.code).toBe('CYCLE_NOT_FOUND');
    });

    it('should resume with null nextQuestion when cursor MCQ id does not exist', async () => {
      const { cycleId } = await startFreshCycle();
      const phantomId = randomUUID();

      await prisma.userMcqCycle.update({
        where: { id: cycleId },
        data: {
          orderedIds: [phantomId],
          nextIndex: 0,
        },
      });

      const response = await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ scope: { topicId } })
        .expect(200);

      expect(response.body.nextQuestion).toBeNull();
      expect(response.body.state).toBe('CYCLE_COMPLETE');
      expect(response.body.cycle.nextIndex).toBe(1);
      expect(response.body.cycle.eligibleCount).toBe(1);
    });

    it('should return 404 QUESTION_NOT_FOUND when question was deleted before submit', async () => {
      const { cycleId, questionId } = await startFreshCycle();

      await prisma.mcqQuestion.delete({
        where: { id: questionId },
      });

      try {
        const response = await request(app)
          .post('/api/practice/main/submit')
          .set('Authorization', `Bearer ${learnerToken}`)
          .send({
            cycleId,
            questionId,
            chosenIndex: 0,
            clientAttemptId: randomUUID(),
          })
          .expect(404);

        expect(response.body.error.code).toBe('QUESTION_NOT_FOUND');
      } finally {
        const recreated = await request(app)
          .post(`/api/notes/${noteId}/mcqs`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            stem: 'Replacement MCQ after delete test',
            options: ['A1', 'B1', 'C1', 'D1'],
            correctIndex: 0,
            status: 'published',
          })
          .expect(201);

        const newId = recreated.body.mcq.id as string;
        if (questionId === mcq1Id) {
          mcq1Id = newId;
        } else if (questionId === mcq2Id) {
          mcq2Id = newId;
        } else {
          mcq3Id = newId;
        }
      }
    });

    it('should include explanation when MCQ has one', async () => {
      // Find an MCQ and update it to have an explanation
      const mcqToUpdate = await prisma.mcqQuestion.findFirst({
        where: {
          note: {
            topicId,
            deletedAt: null,
          },
          deletedAt: null,
          status: 'published',
        },
      });

      await prisma.mcqQuestion.update({
        where: { id: mcqToUpdate!.id },
        data: { explanation: 'This is the explanation' },
      });

      // Clean and start new cycle
      await prisma.userMainAttempt.deleteMany({
        where: {
          user: {
            email: 'test-practice-main-learner@example.com',
          },
        },
      });
      await prisma.userMcqCycle.deleteMany({
        where: {
          user: {
            email: 'test-practice-main-learner@example.com',
          },
        },
      });

      // Start cycle and submit until we find the MCQ with explanation
      let foundExplanation = false;
      for (let i = 0; i < 3; i++) {
        const cycleStart = await request(app)
          .post('/api/practice/main/start-or-resume')
          .set('Authorization', `Bearer ${learnerToken}`)
          .send({ scope: { topicId } })
          .expect(200);

        const submitResponse = await request(app)
          .post('/api/practice/main/submit')
          .set('Authorization', `Bearer ${learnerToken}`)
          .send({
            cycleId: cycleStart.body.cycle.id,
            questionId: cycleStart.body.nextQuestion.id,
            chosenIndex: 0,
            clientAttemptId: randomUUID(),
          })
          .expect(200);

        if (submitResponse.body.explanation) {
          expect(submitResponse.body.explanation).toBe('This is the explanation');
          foundExplanation = true;
          break;
        }
      }

      expect(foundExplanation).toBe(true);
    });

    it('should complete cycle and return CYCLE_COMPLETE state', async () => {
      await startFreshCycle();

      // Submit all 3 questions
      for (let i = 0; i < 3; i++) {
        const startResponse = await request(app)
          .post('/api/practice/main/start-or-resume')
          .set('Authorization', `Bearer ${learnerToken}`)
          .send({ scope: { topicId } })
          .expect(200);

        const submitResponse = await request(app)
          .post('/api/practice/main/submit')
          .set('Authorization', `Bearer ${learnerToken}`)
          .send({
            cycleId: startResponse.body.cycle.id,
            questionId: startResponse.body.nextQuestion.id,
            chosenIndex: 0,
            clientAttemptId: randomUUID(),
          })
          .expect(200);

        if (i === 2) {
          // Last question
          expect(submitResponse.body.state).toBe('CYCLE_COMPLETE');
          expect(submitResponse.body.nextQuestion).toBeNull();
          expect(submitResponse.body.cycle.remaining).toBe(0);
        } else {
          expect(submitResponse.body.state).toBe('IN_PROGRESS');
          expect(submitResponse.body.nextQuestion).not.toBeNull();
        }
      }
    });

    it('should create new cycle with reshuffled order after completing previous', async () => {
      await startFreshCycle();

      // Complete first cycle
      for (let i = 0; i < 3; i++) {
        const startResponse = await request(app)
          .post('/api/practice/main/start-or-resume')
          .set('Authorization', `Bearer ${learnerToken}`)
          .send({ scope: { topicId } })
          .expect(200);

        await request(app)
          .post('/api/practice/main/submit')
          .set('Authorization', `Bearer ${learnerToken}`)
          .send({
            cycleId: startResponse.body.cycle.id,
            questionId: startResponse.body.nextQuestion.id,
            chosenIndex: 0,
            clientAttemptId: randomUUID(),
          })
          .expect(200);
      }

      // Start new cycle
      const newCycleResponse = await request(app)
        .post('/api/practice/main/start-or-resume')
        .set('Authorization', `Bearer ${learnerToken}`)
        .send({ scope: { topicId } })
        .expect(200);

      expect(newCycleResponse.body.cycle.cycleOrdinal).toBe(2);
      expect(newCycleResponse.body.cycle.nextIndex).toBe(0);
      expect(newCycleResponse.body.cycle.eligibleCount).toBe(3);
      expect(newCycleResponse.body.state).toBe('IN_PROGRESS');
      expect(newCycleResponse.body.nextQuestion).not.toBeNull();
    });
  });
});
