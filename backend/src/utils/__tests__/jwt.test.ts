import { signToken, verifyToken, type JwtPayload } from '../jwt';
import { config } from '../../config/env';

describe('JWT utilities', () => {
  const testPayload: JwtPayload = {
    userId: '123e4567-e89b-12d3-a456-426614174000',
    email: 'test@example.com',
    role: 'learner',
  };

  describe('signToken', () => {
    it('should generate a valid JWT token', () => {
      const token = signToken(testPayload);
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3); // JWT has 3 parts
    });

    it('should include userId, email, and role in token', () => {
      const token = signToken(testPayload);
      const decoded = verifyToken(token);

      expect(decoded.userId).toBe(testPayload.userId);
      expect(decoded.email).toBe(testPayload.email);
      expect(decoded.role).toBe(testPayload.role);
    });

    it('should create token for admin role', () => {
      const adminPayload: JwtPayload = {
        ...testPayload,
        role: 'admin',
      };
      const token = signToken(adminPayload);
      const decoded = verifyToken(token);

      expect(decoded.role).toBe('admin');
    });
  });

  describe('verifyToken', () => {
    it('should verify and decode a valid token', () => {
      const token = signToken(testPayload);
      const decoded = verifyToken(token);

      expect(decoded).toMatchObject(testPayload);
    });

    it('should throw error for invalid token', () => {
      expect(() => verifyToken('invalid.token.here')).toThrow('Invalid or expired token');
    });

    it('should throw error for malformed token', () => {
      expect(() => verifyToken('notavalidtoken')).toThrow('Invalid or expired token');
    });

    it('should throw error for token with wrong secret', () => {
      // Create a token with different secret
      const jwt = require('jsonwebtoken');
      const fakeToken = jwt.sign(testPayload, 'wrong-secret-key-that-is-at-least-32-chars-long');

      expect(() => verifyToken(fakeToken)).toThrow('Invalid or expired token');
    });

    it('should throw error for expired token', () => {
      const jwt = require('jsonwebtoken');
      const expiredToken = jwt.sign(testPayload, config.jwt.secret, { expiresIn: '0s' });

      // Small delay to ensure expiration
      return new Promise(resolve => setTimeout(resolve, 100)).then(() => {
        expect(() => verifyToken(expiredToken)).toThrow('Invalid or expired token');
      });
    });
  });
});
