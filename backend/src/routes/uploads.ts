import { Router, Request, Response } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth';
import { prisma } from '../db/client';
import { uploadReferencedByActiveCorpus } from '../utils/uploadAccess';
import { config } from '../config/env';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

// Ensure upload directory exists
if (!fs.existsSync(config.upload.dir)) {
  fs.mkdirSync(config.upload.dir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, config.upload.dir);
  },
  filename: (_req, file, cb) => {
    const uniqueName = `${uuidv4()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: config.upload.maxSizeMB * 1024 * 1024, // Convert MB to bytes
  },
});

// POST /api/uploads - Upload file (admin only)
router.post('/', requireAdmin, upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'No file provided',
          details: {},
        },
      });
      return;
    }

    const uploadRecord = await prisma.upload.create({
      data: {
        ownerUserId: req.auth!.userId,
        storageKey: req.file.filename,
        mimeType: req.file.mimetype,
        byteSize: req.file.size,
      },
      select: {
        id: true,
        mimeType: true,
        byteSize: true,
        createdAt: true,
      },
    });

    res.status(201).json({
      upload: uploadRecord,
    });
  } catch {
    // Clean up file if database insert fails
    if (req.file) {
      const filePath = path.join(config.upload.dir, req.file.filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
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

// GET /api/uploads/:uploadId/file — owner or referenced by non-deleted note (any authenticated user)
router.get('/:uploadId/file', requireAuth, async (req: Request, res: Response) => {
  try {
    const uploadId = req.params.uploadId as string;

    const uploadRecord = await prisma.upload.findUnique({
      where: { id: uploadId },
    });

    if (!uploadRecord) {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Upload not found',
          details: {},
        },
      });
      return;
    }

    // Option A access control: allow if owner OR referenced by active corpus
    const isOwner = uploadRecord.ownerUserId === req.auth!.userId;
    const isCorpusLinked = await uploadReferencedByActiveCorpus(uploadId);

    if (!isOwner && !isCorpusLinked) {
      res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'Access denied to this upload',
          details: {},
        },
      });
      return;
    }

    const filePath = path.resolve(config.upload.dir, uploadRecord.storageKey);

    if (!fs.existsSync(filePath)) {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'File not found on disk',
          details: {},
        },
      });
      return;
    }

    res.setHeader('Content-Type', uploadRecord.mimeType);
    res.setHeader('Content-Length', uploadRecord.byteSize);
    res.sendFile(filePath);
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
