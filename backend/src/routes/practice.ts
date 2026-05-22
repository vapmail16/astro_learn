import { Router, Request, Response } from 'express';
import type { UserMcqCycle } from '@prisma/client';
import { requireAuth } from '../middleware/auth';
import { prisma } from '../db/client';
import { startOrResumeSchema, submitSchema, revisionNextSchema, revisionSubmitSchema } from '../schemas/practice';
import { buildScopeKey } from '../utils/scopeKey';
import { notePreviewFromBlocks } from '../utils/notePreview';
import { ZodError } from 'zod';
import {
  hideIntegrationFixtureMcqsFromGlobalPractice,
  shouldExcludeIntegrationFixtureMcqFromGlobalPractice,
} from '../practice/fixturePracticeExclusion';

/** §4.6 learner-safe question shape (no correctIndex / explanation). */
export type McqPayloadPublic = {
  id: string;
  noteId: string;
  stem: string;
  options: string[];
  shuffleSeed: null;
  noteTitle: string;
  topicName: string | null;
  notePreview: string | null;
};

const router = Router();

/**
 * Helper: Shuffle array using Fisher-Yates algorithm with deterministic seed
 * For Phase 4, we use a simple shuffle without seed (shuffleSeed is always null per §4.6)
 */
function shuffleArray<T>(array: T[]): T[] {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Helper: Get eligible MCQ IDs for scope
 */
async function getEligibleMcqIds(params: {
  topicId?: string;
}): Promise<string[]> {
  const { topicId } = params;

  const applyGlobalIntegrationFixturePoolFilter =
    !topicId && hideIntegrationFixtureMcqsFromGlobalPractice();

  const where: {
    status: 'published';
    deletedAt: null;
    note: {
      deletedAt: null;
      topicId?: string;
    };
  } = {
    status: 'published',
    deletedAt: null,
    note: {
      deletedAt: null,
    },
  };

  if (topicId) {
    where.note.topicId = topicId;
  }

  const mcqs = await prisma.mcqQuestion.findMany({
    where,
    select: {
      id: true,
      stem: true,
      note: {
        select: {
          title: true,
          topic: { select: { name: true } },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  const filtered =
    applyGlobalIntegrationFixturePoolFilter && mcqs.length > 0
      ? mcqs.filter(
          (m) =>
            !shouldExcludeIntegrationFixtureMcqFromGlobalPractice({
              topicName: m.note.topic?.name ?? null,
              noteTitle: m.note.title,
              stem: m.stem,
            }),
        )
      : mcqs;

  return filtered.map((m) => m.id);
}

/**
 * Helper: Build McqPayload from question ID (only learner-visible MCQs).
 */
async function buildMcqPayload(questionId: string): Promise<McqPayloadPublic | null> {
  const mcq = await prisma.mcqQuestion.findFirst({
    where: {
      id: questionId,
      deletedAt: null,
      status: 'published',
      note: { deletedAt: null },
    },
    select: {
      id: true,
      noteId: true,
      stem: true,
      options: true,
      note: {
        select: {
          title: true,
          blocks: true,
          topic: { select: { name: true } },
        },
      },
    },
  });

  if (!mcq) {
    return null;
  }

  if (
    hideIntegrationFixtureMcqsFromGlobalPractice() &&
    shouldExcludeIntegrationFixtureMcqFromGlobalPractice({
      topicName: mcq.note.topic?.name ?? null,
      noteTitle: mcq.note.title,
      stem: mcq.stem,
    })
  ) {
    return null;
  }

  return {
    id: mcq.id,
    noteId: mcq.noteId,
    stem: mcq.stem,
    options: mcq.options,
    shuffleSeed: null,
    noteTitle: mcq.note.title,
    topicName: mcq.note.topic?.name ?? null,
    notePreview: notePreviewFromBlocks(mcq.note.blocks),
  };
}

/**
 * Advance stored cursor past IDs that are no longer publishable (draft/unpublished/deleted note/MCQ).
 * Prevents clients seeing nextQuestion=null while state stays IN_PROGRESS.
 */
async function syncCycleCursorToRenderableQuestion(cycle: UserMcqCycle): Promise<UserMcqCycle> {
  let idx = cycle.nextIndex;
  const ids = cycle.orderedIds;
  while (idx < ids.length) {
    const payload = await buildMcqPayload(ids[idx]);
    if (payload) {
      break;
    }
    idx += 1;
  }
  if (idx !== cycle.nextIndex) {
    return prisma.userMcqCycle.update({
      where: { id: cycle.id },
      data: { nextIndex: idx },
    });
  }
  return cycle;
}

// POST /api/practice/main/start-or-resume — §4.6 Main practice mode
router.post('/practice/main/start-or-resume', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const data = startOrResumeSchema.parse(req.body);
    const userId = req.auth!.userId;
    const topicId = data.scope.topicId;

    // Build scopeKey
    const scopeKey = buildScopeKey({ topicId, userId });

    // Check for existing cycle
    let cycle = await prisma.userMcqCycle.findUnique({
      where: {
        userId_scopeKey: {
          userId,
          scopeKey,
        },
      },
    });

    if (data.forceNewCycle === true && cycle) {
      await prisma.userMcqCycle.delete({
        where: {
          userId_scopeKey: {
            userId,
            scopeKey,
          },
        },
      });
      cycle = null;
    }

    // If no cycle exists or cycle is complete, create new cycle
    if (!cycle || cycle.nextIndex >= cycle.orderedIds.length) {
      // Get eligible MCQ IDs
      const eligibleIds = await getEligibleMcqIds({ topicId });

      if (eligibleIds.length === 0) {
        res.status(409).json({
          error: {
            code: 'EMPTY_POOL',
            message: 'No published questions available in this scope',
            details: {},
          },
        });
        return;
      }

      // Shuffle for new cycle
      const shuffledIds = shuffleArray(eligibleIds);

      // Create or update cycle
      if (!cycle) {
        cycle = await prisma.userMcqCycle.create({
          data: {
            userId,
            scopeKey,
            orderedIds: shuffledIds,
            nextIndex: 0,
            cycleOrdinal: 1,
          },
        });
      } else {
        // Cycle was complete, create new cycle with incremented ordinal
        cycle = await prisma.userMcqCycle.update({
          where: {
            userId_scopeKey: {
              userId,
              scopeKey,
            },
          },
          data: {
            orderedIds: shuffledIds,
            nextIndex: 0,
            cycleOrdinal: cycle.cycleOrdinal + 1,
          },
        });
      }
    }

    cycle = await syncCycleCursorToRenderableQuestion(cycle);

    // Get next question
    const nextQuestionId = cycle.orderedIds[cycle.nextIndex];
    const nextQuestion = nextQuestionId ? await buildMcqPayload(nextQuestionId) : null;

    const state = cycle.nextIndex >= cycle.orderedIds.length ? 'CYCLE_COMPLETE' : 'IN_PROGRESS';

    res.status(200).json({
      scopeKey: cycle.scopeKey,
      cycle: {
        id: cycle.id,
        eligibleCount: cycle.orderedIds.length,
        nextIndex: cycle.nextIndex,
        cycleOrdinal: cycle.cycleOrdinal,
        createdAt: cycle.createdAt.toISOString(),
      },
      nextQuestion,
      state,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request body',
          details: { issues: error.errors },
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

// POST /api/practice/main/submit — §4.6 Submit answer with idempotency
router.post('/practice/main/submit', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const data = submitSchema.parse(req.body);
    const userId = req.auth!.userId;

    // Use transaction for atomic operations
    const result = await prisma.$transaction(async (tx) => {
      // Lock the cycle row
      const cycle = await tx.userMcqCycle.findUnique({
        where: { id: data.cycleId },
      });

      if (!cycle || cycle.userId !== userId) {
        throw new Error('CYCLE_NOT_FOUND');
      }

      // Check for existing attempt (idempotency) BEFORE validating cursor
      const existingAttempt = await tx.userMainAttempt.findUnique({
        where: {
          cycleId_questionId: {
            cycleId: data.cycleId,
            questionId: data.questionId,
          },
        },
      });

      let attempt;
      let advancedCycle = cycle;

      if (existingAttempt) {
        // Idempotent replay: return existing attempt and current cycle state
        attempt = existingAttempt;
        advancedCycle = cycle; // Use current cycle state (already advanced)
      } else {
        // Validate cursor position matches questionId for NEW attempts
        const expectedQuestionId = cycle.orderedIds[cycle.nextIndex];
        if (expectedQuestionId !== data.questionId) {
          throw new Error('SCOPE_MISMATCH');
        }
        // Get question to check correctness
        const mcq = await tx.mcqQuestion.findUnique({
          where: { id: data.questionId },
          select: { correctIndex: true, explanation: true },
        });

        if (!mcq) {
          throw new Error('QUESTION_NOT_FOUND');
        }

        const correct = data.chosenIndex === mcq.correctIndex;

        // Record attempt
        attempt = await tx.userMainAttempt.create({
          data: {
            userId,
            cycleId: data.cycleId,
            questionId: data.questionId,
            chosenIndex: data.chosenIndex,
            correct,
            clientAttemptId: data.clientAttemptId,
            startedAtMs: data.startedAtMs ? BigInt(data.startedAtMs) : null,
          },
        });

        // Advance cursor
        advancedCycle = await tx.userMcqCycle.update({
          where: { id: data.cycleId },
          data: { nextIndex: cycle.nextIndex + 1 },
        });
      }

      return { attempt, cycle: advancedCycle };
    });

    // Get MCQ details for response
    const mcq = await prisma.mcqQuestion.findUnique({
      where: { id: data.questionId },
      select: { correctIndex: true, explanation: true },
    });

    // Align cursor with publishable MCQs, then compute next question (matches start-or-resume).
    let advanced = result.cycle;
    advanced = await syncCycleCursorToRenderableQuestion(advanced);

    // Get next question
    const nextIndex = advanced.nextIndex;
    const nextQuestionId = advanced.orderedIds[nextIndex];
    const nextQuestion = nextQuestionId ? await buildMcqPayload(nextQuestionId) : null;

    const remaining = advanced.orderedIds.length - nextIndex;
    const state = remaining === 0 ? 'CYCLE_COMPLETE' : 'IN_PROGRESS';

    res.status(200).json({
      correct: result.attempt.correct,
      correctIndex: mcq!.correctIndex,
      explanation: mcq!.explanation || undefined,
      cycle: {
        nextIndex,
        remaining,
      },
      nextQuestion,
      state,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request body',
          details: { issues: error.errors },
        },
      });
      return;
    }

    if (error instanceof Error) {
      if (error.message === 'SCOPE_MISMATCH') {
        res.status(409).json({
          error: {
            code: 'SCOPE_MISMATCH',
            message: 'Question does not match current cycle position',
            details: {},
          },
        });
        return;
      }
      if (error.message === 'CYCLE_NOT_FOUND') {
        res.status(404).json({
          error: {
            code: 'CYCLE_NOT_FOUND',
            message: 'Practice cycle not found',
            details: {},
          },
        });
        return;
      }
      if (error.message === 'QUESTION_NOT_FOUND') {
        res.status(404).json({
          error: {
            code: 'QUESTION_NOT_FOUND',
            message: 'Question not found',
            details: {},
          },
        });
        return;
      }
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

// POST /api/practice/revision/next — §4.7 Revision mode
router.post('/practice/revision/next', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const data = revisionNextSchema.parse(req.body);
    const userId = req.auth!.userId;
    const topicId = data.topicId;

    // Get all questions this user has attempted in Main mode
    // §5.5: Eligibility = at least one Main submit (even if incorrect)
    const attemptedQuestionIds = await prisma.userMainAttempt.findMany({
      where: {
        userId,
        // Filter by topic if provided
        ...(topicId && {
          question: {
            note: {
              topicId,
              deletedAt: null,
            },
          },
        }),
      },
      select: {
        questionId: true,
      },
      distinct: ['questionId'],
    });

    const questionIds = attemptedQuestionIds.map((a) => a.questionId);

    // If no attempts, return empty pool
    if (questionIds.length === 0) {
      res.status(200).json({
        question: null,
        poolStats: {
          eligible: 0,
        },
      });
      return;
    }

    const applyGlobalIntegrationFixtureRevisionFilter =
      !topicId && hideIntegrationFixtureMcqsFromGlobalPractice();

    // Get eligible questions (must be published and not soft-deleted) from attempted set
    // §5.5: Draft/unpublished excluded when sampling Revision
    const eligibleQuestions = await prisma.mcqQuestion.findMany({
      where: {
        id: {
          in: questionIds,
        },
        status: 'published',
        deletedAt: null,
        note: {
          deletedAt: null,
          ...(topicId && { topicId }),
        },
      },
      select: {
        id: true,
        stem: true,
        note: {
          select: {
            title: true,
            topic: { select: { name: true } },
          },
        },
      },
    });

    const filteredEligibleQuestions =
      applyGlobalIntegrationFixtureRevisionFilter && eligibleQuestions.length > 0
        ? eligibleQuestions.filter(
            (q) =>
              !shouldExcludeIntegrationFixtureMcqFromGlobalPractice({
                topicName: q.note.topic?.name ?? null,
                noteTitle: q.note.title,
                stem: q.stem,
              }),
          )
        : eligibleQuestions;

    const eligibleCount = filteredEligibleQuestions.length;

    // If no eligible questions, return empty pool
    if (eligibleCount === 0) {
      res.status(200).json({
        question: null,
        poolStats: {
          eligible: 0,
        },
      });
      return;
    }

    // Sample one question uniformly at random (§4.7: baseline uniform sampling)
    const randomIndex = Math.floor(Math.random() * eligibleCount);
    const selectedQuestionId = filteredEligibleQuestions[randomIndex].id;

    // Build McqPayload
    const question = await buildMcqPayload(selectedQuestionId);

    res.status(200).json({
      question,
      poolStats: {
        eligible: eligibleCount,
      },
    });
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request body',
          details: { issues: error.errors },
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

// POST /api/practice/revision/submit — grade selected revision answer without advancing cycle state
router.post('/practice/revision/submit', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const data = revisionSubmitSchema.parse(req.body);
    const userId = req.auth!.userId;

    const attempted = await prisma.userMainAttempt.findFirst({
      where: {
        userId,
        questionId: data.questionId,
      },
      select: { id: true },
    });
    if (!attempted) {
      res.status(404).json({
        error: {
          code: 'QUESTION_NOT_FOUND',
          message: 'Question not found in revision pool',
          details: {},
        },
      });
      return;
    }

    const mcq = await prisma.mcqQuestion.findFirst({
      where: {
        id: data.questionId,
        status: 'published',
        deletedAt: null,
        note: {
          deletedAt: null,
        },
      },
      select: {
        correctIndex: true,
        explanation: true,
      },
    });
    if (!mcq) {
      res.status(404).json({
        error: {
          code: 'QUESTION_NOT_FOUND',
          message: 'Question not found in revision pool',
          details: {},
        },
      });
      return;
    }

    res.status(200).json({
      correct: data.chosenIndex === mcq.correctIndex,
      correctIndex: mcq.correctIndex,
      explanation: mcq.explanation || undefined,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request body',
          details: { issues: error.errors },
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

// GET /api/practice/test-published-only — Phase 3 integration probe (replaced by Phase 4 Main routes).
// Returns only published MCQs on non-deleted notes, each as §4.6 McqPayload (no solution leakage).
router.get('/practice/test-published-only', requireAuth, async (req: Request, res: Response) => {
  try {
    const topicId = req.query.topicId as string | undefined;

    const where: {
      status: 'published';
      deletedAt: null;
      note: {
        deletedAt: null;
        topicId?: string;
      };
    } = {
      status: 'published',
      deletedAt: null,
      note: {
        deletedAt: null,
      },
    };

    if (topicId) {
      where.note.topicId = topicId;
    }

    const rows = await prisma.mcqQuestion.findMany({
      where,
      select: {
        id: true,
        stem: true,
        options: true,
        noteId: true,
        note: {
          select: {
            title: true,
            blocks: true,
            topic: { select: { name: true } },
          },
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    const mcqs: McqPayloadPublic[] = rows.map((row) => ({
      id: row.id,
      noteId: row.noteId,
      stem: row.stem,
      options: row.options,
      shuffleSeed: null,
      noteTitle: row.note.title,
      topicName: row.note.topic?.name ?? null,
      notePreview: notePreviewFromBlocks(row.note.blocks),
    }));

    res.status(200).json({
      mcqs,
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

export default router;
