import { Request, Response, NextFunction } from 'express';
import { requireAuth, requireAdmin } from '../auth';
import { signToken } from '../../utils/jwt';

describe('Auth Middleware', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockReq = {
      headers: {},
    };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    mockNext = jest.fn();
  });

  describe('requireAuth', () => {
    it('should call next() with valid token', () => {
      const token = signToken({
        userId: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        role: 'learner',
      });

      mockReq.headers = {
        authorization: `Bearer ${token}`,
      };

      requireAuth(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
      expect(mockReq.auth).toMatchObject({
        userId: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        role: 'learner',
      });
    });

    it('should return 401 when authorization header is missing', () => {
      requireAuth(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Missing authorization header',
          details: {},
        },
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when token is invalid', () => {
      mockReq.headers = {
        authorization: 'Bearer invalid.token.here',
      };

      requireAuth(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid or expired token',
          details: {},
        },
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when Bearer prefix is missing', () => {
      const token = signToken({
        userId: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        role: 'learner',
      });

      mockReq.headers = {
        authorization: token, // Missing 'Bearer '
      };

      requireAuth(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid authorization header format',
          details: {},
        },
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should work with admin role', () => {
      const token = signToken({
        userId: '123e4567-e89b-12d3-a456-426614174000',
        email: 'admin@example.com',
        role: 'admin',
      });

      mockReq.headers = {
        authorization: `Bearer ${token}`,
      };

      requireAuth(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
      expect(mockReq.auth?.role).toBe('admin');
    });
  });

  describe('requireAdmin', () => {
    it('should call next() for admin user', () => {
      const token = signToken({
        userId: '123e4567-e89b-12d3-a456-426614174000',
        email: 'admin@example.com',
        role: 'admin',
      });

      mockReq.headers = {
        authorization: `Bearer ${token}`,
      };

      requireAdmin(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should return 403 FORBIDDEN_ROLE for learner', () => {
      const token = signToken({
        userId: '123e4567-e89b-12d3-a456-426614174000',
        email: 'learner@example.com',
        role: 'learner',
      });

      mockReq.headers = {
        authorization: `Bearer ${token}`,
      };

      requireAdmin(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: {
          code: 'FORBIDDEN_ROLE',
          message: 'Admin role required',
          details: {},
        },
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when token is missing', () => {
      requireAdmin(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when token is invalid', () => {
      mockReq.headers = {
        authorization: 'Bearer invalid.token',
      };

      requireAdmin(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when Bearer prefix is missing', () => {
      const token = signToken({
        userId: '123e4567-e89b-12d3-a456-426614174000',
        email: 'admin@example.com',
        role: 'admin',
      });

      mockReq.headers = {
        authorization: token, // Missing 'Bearer '
      };

      requireAdmin(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid authorization header format',
          details: {},
        },
      });
      expect(mockNext).not.toHaveBeenCalled();
    });
  });
});
