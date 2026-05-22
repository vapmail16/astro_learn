import { Router, Request, Response } from 'express';
import { requireAdmin } from '../middleware/auth';
import { prisma } from '../db/client';
import { createMcqSchema, updateMcqSchema } from '../schemas/mcqs';
import { McqStatus } from '@prisma/client';

const router = Router();

// GET /api/notes/:noteId/mcqs - List all MCQs for a note (admin only)
router.get('/notes/:noteId/mcqs', requireAdmin, async (req: Request, res: Response) => {
  try {
    const noteId = req.params.noteId as string;

    // Verify note exists
    const note = await prisma.studyNote.findFirst({
      where: {
        id: noteId,
        deletedAt: null,
      },
    });

    if (!note) {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Note not found',
          details: {},
        },
      });
      return;
    }

    const mcqs = await prisma.mcqQuestion.findMany({
      where: {
        noteId,
        deletedAt: null,
      },
      select: {
        id: true,
        stem: true,
        options: true,
        correctIndex: true,
        explanation: true,
        status: true,
        noteId: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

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

// POST /api/notes/:noteId/mcqs - Create MCQ (admin only)
router.post('/notes/:noteId/mcqs', requireAdmin, async (req: Request, res: Response) => {
  try {
    const noteId = req.params.noteId as string;
    const data = createMcqSchema.parse(req.body);

    // Verify note exists
    const note = await prisma.studyNote.findFirst({
      where: {
        id: noteId,
        deletedAt: null,
      },
    });

    if (!note) {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Note not found',
          details: {},
        },
      });
      return;
    }

    const mcq = await prisma.mcqQuestion.create({
      data: {
        noteId,
        stem: data.stem,
        options: data.options,
        correctIndex: data.correctIndex,
        explanation: data.explanation,
        status: data.status as McqStatus,
      },
      select: {
        id: true,
        stem: true,
        options: true,
        correctIndex: true,
        explanation: true,
        status: true,
        noteId: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    res.status(201).json({
      mcq,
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

// PATCH /api/mcqs/:mcqId - Update MCQ (admin only)
router.patch('/mcqs/:mcqId', requireAdmin, async (req: Request, res: Response) => {
  try {
    const mcqId = req.params.mcqId as string;
    const data = updateMcqSchema.parse(req.body);

    // Verify MCQ exists
    const existingMcq = await prisma.mcqQuestion.findFirst({
      where: {
        id: mcqId,
        deletedAt: null,
      },
    });

    if (!existingMcq) {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'MCQ not found',
          details: {},
        },
      });
      return;
    }

    const updateData: {
      stem?: string;
      options?: string[];
      correctIndex?: number;
      explanation?: string | null;
      status?: McqStatus;
    } = {};

    if (data.stem !== undefined) updateData.stem = data.stem;
    if (data.options !== undefined) updateData.options = data.options;
    if (data.correctIndex !== undefined) updateData.correctIndex = data.correctIndex;
    if (data.explanation !== undefined) updateData.explanation = data.explanation;
    if (data.status !== undefined) updateData.status = data.status as McqStatus;

    const mcq = await prisma.mcqQuestion.update({
      where: { id: mcqId },
      data: updateData,
      select: {
        id: true,
        stem: true,
        options: true,
        correctIndex: true,
        explanation: true,
        status: true,
        noteId: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    res.status(200).json({
      mcq,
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

// DELETE /api/mcqs/:mcqId - Soft-delete MCQ (admin only)
router.delete('/mcqs/:mcqId', requireAdmin, async (req: Request, res: Response) => {
  try {
    const mcqId = req.params.mcqId as string;

    // Verify MCQ exists
    const existingMcq = await prisma.mcqQuestion.findFirst({
      where: {
        id: mcqId,
        deletedAt: null,
      },
    });

    if (!existingMcq) {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'MCQ not found',
          details: {},
        },
      });
      return;
    }

    await prisma.mcqQuestion.update({
      where: { id: mcqId },
      data: {
        deletedAt: new Date(),
      },
    });

    res.status(204).send();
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
