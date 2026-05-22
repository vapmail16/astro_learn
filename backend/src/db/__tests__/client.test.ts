import { prisma, connectDatabase, disconnectDatabase } from '../client';

describe('Database Client', () => {
  afterAll(async () => {
    await disconnectDatabase();
  });

  describe('connectDatabase', () => {
    it('should connect successfully', async () => {
      await expect(connectDatabase()).resolves.not.toThrow();
    });

    it('should verify connection with a simple query', async () => {
      await connectDatabase();
      const result = await prisma.$queryRaw<Array<{ value: number }>>`SELECT 1 as value`;
      expect(result).toEqual([{ value: 1 }]);
    });

    it('should throw error on connection failure', async () => {
      // Mock $connect to throw an error
      const originalConnect = prisma.$connect;
      prisma.$connect = jest.fn().mockRejectedValue(new Error('Connection failed'));

      await expect(connectDatabase()).rejects.toThrow('Connection failed');

      // Restore original
      prisma.$connect = originalConnect;
    });
  });

  describe('disconnectDatabase', () => {
    it('should disconnect successfully', async () => {
      await expect(disconnectDatabase()).resolves.not.toThrow();
    });
  });

  describe('prisma client', () => {
    it('should be exported', () => {
      expect(prisma).toBeDefined();
      expect(prisma.$connect).toBeDefined();
      expect(prisma.$disconnect).toBeDefined();
    });
  });
});
