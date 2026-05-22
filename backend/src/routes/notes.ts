import { Router, Request, Response } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth';
import { prisma } from '../db/client';
import { createNoteSchema, updateNoteSchema } from '../schemas/topics';
import { Prisma } from '@prisma/client';
import { dedupeNotesByTitle } from '../curriculum/dedupeNotesByTitle';

const router = Router();

// GET /api/topics/:topicId/notes - List note summaries (authenticated learners + admins)
router.get('/topics/:topicId/notes', requireAuth, async (req: Request, res: Response) => {
  try {
    const topicId = req.params.topicId as string;

    // Verify topic exists
    const topic = await prisma.topic.findUnique({
      where: { id: topicId },
    });

    if (!topic) {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Topic not found',
          details: {},
        },
      });
      return;
    }

    const rows = await prisma.studyNote.findMany({
      where: {
        topicId,
        deletedAt: null,
      },
      select: {
        id: true,
        title: true,
        sortOrder: true,
      },
      orderBy: {
        sortOrder: 'asc',
      },
    });

    const notes = dedupeNotesByTitle(rows);

    res.status(200).json({
      notes,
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

// POST /api/topics/:topicId/notes - Create a note (admin only)
router.post('/topics/:topicId/notes', requireAdmin, async (req: Request, res: Response) => {
  try {
    const topicId = req.params.topicId as string;
    const { title, blocks, sortOrder } = createNoteSchema.parse(req.body);

    // Verify topic exists
    const topic = await prisma.topic.findUnique({
      where: { id: topicId },
    });

    if (!topic) {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Topic not found',
          details: {},
        },
      });
      return;
    }

    const note = await prisma.studyNote.create({
      data: {
        topicId,
        title,
        blocks: blocks as Prisma.JsonArray,
        sortOrder: sortOrder ?? 0,
      },
      select: {
        id: true,
        title: true,
        blocks: true,
        sortOrder: true,
      },
    });

    res.status(201).json({
      note,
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

// GET /api/notes/:noteId - Full note with blocks (authenticated learners + admins)
router.get('/notes/:noteId', requireAuth, async (req: Request, res: Response) => {
  try {
    const noteId = req.params.noteId as string;

    const note = await prisma.studyNote.findFirst({
      where: {
        id: noteId,
        deletedAt: null,
      },
      select: {
        id: true,
        title: true,
        blocks: true,
        sortOrder: true,
        topicId: true,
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

    res.status(200).json({
      note,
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

// PATCH /api/notes/:noteId - Update note (admin only)
router.patch('/notes/:noteId', requireAdmin, async (req: Request, res: Response) => {
  try {
    const noteId = req.params.noteId as string;
    const data = updateNoteSchema.parse(req.body);

    // Verify note exists and not deleted
    const existingNote = await prisma.studyNote.findFirst({
      where: {
        id: noteId,
        deletedAt: null,
      },
    });

    if (!existingNote) {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Note not found',
          details: {},
        },
      });
      return;
    }

    const updateData: Prisma.StudyNoteUpdateInput = {};
    if (data.title !== undefined) updateData.title = data.title;
    if (data.blocks !== undefined) updateData.blocks = data.blocks as Prisma.JsonArray;
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;

    const note = await prisma.studyNote.update({
      where: { id: noteId },
      data: updateData,
      select: {
        id: true,
        title: true,
        blocks: true,
        sortOrder: true,
        topicId: true,
      },
    });

    res.status(200).json({
      note,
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

// DELETE /api/notes/:noteId - Soft-delete note (admin only)
router.delete('/notes/:noteId', requireAdmin, async (req: Request, res: Response) => {
  try {
    const noteId = req.params.noteId as string;

    // Verify note exists and not already deleted
    const existingNote = await prisma.studyNote.findFirst({
      where: {
        id: noteId,
        deletedAt: null,
      },
    });

    if (!existingNote) {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Note not found',
          details: {},
        },
      });
      return;
    }

    await prisma.studyNote.update({
      where: { id: noteId },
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
