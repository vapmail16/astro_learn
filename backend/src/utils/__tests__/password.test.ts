import { hashPassword, comparePassword } from '../password';

describe('Password utilities', () => {
  const testPassword = 'SecurePassword123!';

  describe('hashPassword', () => {
    it('should hash a password', async () => {
      const hash = await hashPassword(testPassword);

      expect(hash).toBeDefined();
      expect(typeof hash).toBe('string');
      expect(hash).not.toBe(testPassword);
      expect(hash.length).toBeGreaterThan(0);
    });

    it('should generate different hashes for same password', async () => {
      const hash1 = await hashPassword(testPassword);
      const hash2 = await hashPassword(testPassword);

      expect(hash1).not.toBe(hash2); // Different salts
    });

    it('should create valid bcrypt hash', async () => {
      const hash = await hashPassword(testPassword);

      // Bcrypt hashes start with $2a$, $2b$, or $2y$
      expect(hash).toMatch(/^\$2[aby]\$/);
    });
  });

  describe('comparePassword', () => {
    it('should return true for matching password', async () => {
      const hash = await hashPassword(testPassword);
      const isMatch = await comparePassword(testPassword, hash);

      expect(isMatch).toBe(true);
    });

    it('should return false for non-matching password', async () => {
      const hash = await hashPassword(testPassword);
      const isMatch = await comparePassword('WrongPassword', hash);

      expect(isMatch).toBe(false);
    });

    it('should return false for empty password', async () => {
      const hash = await hashPassword(testPassword);
      const isMatch = await comparePassword('', hash);

      expect(isMatch).toBe(false);
    });

    it('should work with different passwords and hashes', async () => {
      const password1 = 'Password1!';
      const password2 = 'Password2!';

      const hash1 = await hashPassword(password1);
      const hash2 = await hashPassword(password2);

      expect(await comparePassword(password1, hash1)).toBe(true);
      expect(await comparePassword(password2, hash2)).toBe(true);
      expect(await comparePassword(password1, hash2)).toBe(false);
      expect(await comparePassword(password2, hash1)).toBe(false);
    });
  });
});
