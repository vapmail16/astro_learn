import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt';

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Missing authorization header',
        details: {},
      },
    });
    return;
  }

  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid authorization header format',
        details: {},
      },
    });
    return;
  }

  const token = authHeader.substring(7); // Remove 'Bearer ' prefix

  try {
    const payload = verifyToken(token);
    req.auth = payload;
    next();
  } catch {
    res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid or expired token',
        details: {},
      },
    });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  // First, authenticate the request using requireAuth
  requireAuth(req, res, () => {
    // Then, check if user is admin
    if (req.auth!.role !== 'admin') {
      res.status(403).json({
        error: {
          code: 'FORBIDDEN_ROLE',
          message: 'Admin role required',
          details: {},
        },
      });
      return;
    }

    next();
  });
}
