import { Router, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { requireAuth, requireAdmin } from '../middleware/auth';
import { prisma } from '../db/client';
import { createTopicSchema } from '../schemas/topics';
import { CURRICULUM_TOPIC_NAME } from '../curriculum/constants';
import { dedupeTopicsByName } from '../curriculum/dedupeTopicsByName';
import {
  hideEmptyTopicsForLearners,
  hideIntegrationFixtureTopicsForLearners,
  hideSessionDuplicateTopicsForLearners,
  isIntegrationFixtureTopicName,
  isSessionNoteDuplicateTopic,
} from '../curriculum/integrationFixtureTopics';
import { sortTopicsCurriculumFirst } from '../curriculum/sortTopicsCurriculumFirst';

const router = Router();
const normalizeTopicName = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
const collapseTopicNameWhitespace = (name: string) => name.trim().replace(/\s+/g, ' ');

// GET /api/topics - List all topics (both admin and learner)
router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    let rows = await prisma.topic.findMany({
      select: {
        id: true,
        name: true,
        createdAt: true,
        _count: {
          select: {
            notes: { where: { deletedAt: null } },
          },
        },
      },
    });

    const role = req.auth?.role;

    if (role === 'learner' && hideEmptyTopicsForLearners()) {
      rows = rows.filter((t) => t._count.notes > 0);
    }

    if (role === 'learner' && hideSessionDuplicateTopicsForLearners()) {
      rows = rows.filter((t) => !isSessionNoteDuplicateTopic(t.name));
    }
    if (role === 'learner' && hideIntegrationFixtureTopicsForLearners()) {
      rows = rows.filter((t) => !isIntegrationFixtureTopicName(t.name));
    }

    const mapped = rows.map(({ id, name, createdAt }) => ({ id, name, createdAt }));
    // Admin + learner views both collapse legacy duplicate names; deleting one visible row removes all normalized duplicates.
    const dedupedTopics = dedupeTopicsByName(mapped);

    const topics = sortTopicsCurriculumFirst(
      dedupedTopics.map(({ id, name }) => ({ id, name })),
      CURRICULUM_TOPIC_NAME
    );

    res.setHeader('Cache-Control', 'private, no-store');
    res.status(200).json({
      topics,
    });
  } catch {
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
        details: {},
      },
    });
  }
});

// POST /api/topics - Create topic (admin only)
router.post('/', requireAdmin, async (req: Request, res: Response) => {
  try {
    const { name } = createTopicSchema.parse(req.body);
    const normalizedName = collapseTopicNameWhitespace(name);

    const existing = await prisma.topic.findFirst({
      where: {
        name: {
          equals: normalizedName,
          mode: 'insensitive',
        },
      },
      select: { id: true },
    });
    if (existing) {
      res.status(409).json({
        error: {
          code: 'CONFLICT',
          message: 'Topic already exists',
          details: {},
        },
      });
      return;
    }

    const topic = await prisma.topic.create({
      data: {
        name: normalizedName,
      },
      select: {
        id: true,
        name: true,
      },
    });

    res.status(201).json({
      topic,
    });
  } catch (error) {
    if (error instanceof Error && 'issues' in error) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: error,
        },
      });
      return;
    }

    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
        details: {},
      },
    });
  }
});

/** Hard-delete topic + notes + MCQs; removes learner main attempts that reference those MCQs (FK Restrict). Admin only. */
router.delete('/:topicId', requireAdmin, async (req: Request, res: Response) => {
  const parsed = z.string().uuid().safeParse(req.params.topicId);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid topic id',
        details: {},
      },
    });
    return;
  }
  const topicId = parsed.data;

  try {
    const exists = await prisma.topic.findUnique({
      where: { id: topicId },
      select: { id: true, name: true },
    });
    if (!exists) {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Topic not found',
          details: {},
        },
      });
      return;
    }
    const normalizedTopicName = normalizeTopicName(exists.name);
    const duplicateRows = await prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT id
      FROM topics
      WHERE lower(regexp_replace(trim(name), '\\s+', ' ', 'g')) = ${normalizedTopicName}
    `);
    const topicIdsToDelete =
      duplicateRows.length > 0 ? duplicateRows.map((row) => row.id) : [topicId];

    await prisma.$transaction(async (tx) => {
      const notes = await tx.studyNote.findMany({
        where: { topicId: { in: topicIdsToDelete } },
        select: { id: true },
      });
      const noteIds = notes.map((n) => n.id);

      if (noteIds.length > 0) {
        const questions = await tx.mcqQuestion.findMany({
          where: { noteId: { in: noteIds } },
          select: { id: true },
        });
        const questionIds = questions.map((q) => q.id);
        if (questionIds.length > 0) {
          await tx.userMainAttempt.deleteMany({
            where: { questionId: { in: questionIds } },
          });
        }
        await tx.mcqQuestion.deleteMany({ where: { noteId: { in: noteIds } } });
      }

      await tx.studyNote.deleteMany({ where: { topicId: { in: topicIdsToDelete } } });
      await tx.topic.deleteMany({ where: { id: { in: topicIdsToDelete } } });
    });

    res.status(204).send();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Topic not found',
          details: {},
        },
      });
      return;
    }
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
        details: {},
      },
    });
  }
});

export default router;
