import { Router, Request, Response } from 'express';
import { prisma } from '../db/client';
import { hashPassword, comparePassword } from '../utils/password';
import { signToken } from '../utils/jwt';
import { registerSchema, registerAdminSchema, loginSchema } from '../schemas/auth';
import { requireAuth } from '../middleware/auth';
import { config } from '../config/env';
import { timingSafeEqual } from 'crypto';

const router = Router();

// POST /api/auth/register - Register new learner
router.post('/register', async (req: Request, res: Response) => {
  try {
    const { email, password } = registerSchema.parse(req.body);

    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      res.status(409).json({
        error: {
          code: 'DUPLICATE_EMAIL',
          message: 'Email already exists',
          details: {},
        },
      });
      return;
    }

    // Hash password and create user
    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        role: 'LEARNER',
      },
      select: {
        id: true,
        email: true,
        role: true,
      },
    });

    res.status(201).json({
      user: {
        id: user.id,
        email: user.email,
        role: user.role.toLowerCase(),
      },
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

// POST /api/auth/register-admin - Register new admin (bootstrap)
router.post('/register-admin', async (req: Request, res: Response) => {
  try {
    const { email, password, bootstrapSecret } = registerAdminSchema.parse(req.body);

    // Check if bootstrap is enabled
    if (!config.adminBootstrap.enabled) {
      res.status(403).json({
        error: {
          code: 'BOOTSTRAP_DISABLED',
          message: 'Admin bootstrap is disabled',
          details: {},
        },
      });
      return;
    }

    // Timing-safe compare of bootstrap secret
    const configSecret = Buffer.from(config.adminBootstrap.secret);
    const providedSecret = Buffer.from(bootstrapSecret);

    if (configSecret.length !== providedSecret.length ||
        !timingSafeEqual(configSecret, providedSecret)) {
      res.status(403).json({
        error: {
          code: 'BOOTSTRAP_FORBIDDEN',
          message: 'Invalid bootstrap secret',
          details: {},
        },
      });
      return;
    }

    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      res.status(409).json({
        error: {
          code: 'DUPLICATE_EMAIL',
          message: 'Email already exists',
          details: {},
        },
      });
      return;
    }

    // Hash password and create admin user
    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        role: 'ADMIN',
      },
      select: {
        id: true,
        email: true,
        role: true,
      },
    });

    res.status(201).json({
      user: {
        id: user.id,
        email: user.email,
        role: user.role.toLowerCase(),
      },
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

// POST /api/auth/login - Login
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = loginSchema.parse(req.body);

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid email or password',
          details: {},
        },
      });
      return;
    }

    // Check password
    const isValidPassword = await comparePassword(password, user.passwordHash);

    if (!isValidPassword) {
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid email or password',
          details: {},
        },
      });
      return;
    }

    // Generate JWT
    const accessToken = signToken({
      userId: user.id,
      email: user.email,
      role: user.role.toLowerCase() as 'admin' | 'learner',
    });

    res.status(200).json({
      accessToken,
      expiresIn: config.jwt.expiresIn,
      user: {
        id: user.id,
        email: user.email,
        role: user.role.toLowerCase(),
      },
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

// POST /api/auth/logout - Logout (client-side only for v1)
router.post('/logout', requireAuth, (_req: Request, res: Response) => {
  res.status(204).send();
});

// GET /api/auth/me - Get current user
router.get('/me', requireAuth, async (req: Request, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.auth!.userId },
      select: {
        id: true,
        email: true,
        role: true,
      },
    });

    if (!user) {
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'User not found',
          details: {},
        },
      });
      return;
    }

    res.status(200).json({
      user: {
        id: user.id,
        email: user.email,
        role: user.role.toLowerCase(),
      },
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
