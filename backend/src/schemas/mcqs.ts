import { z } from 'zod';

export const createMcqSchema = z.object({
  stem: z.string().min(1, 'Stem is required'),
  options: z.array(z.string()).length(4, 'Exactly 4 options are required'),
  correctIndex: z.number().int().min(0).max(3, 'correctIndex must be 0, 1, 2, or 3'),
  explanation: z.string().optional(),
  status: z.enum(['draft', 'published']).optional().default('draft'),
});

export const updateMcqSchema = z.object({
  stem: z.string().min(1, 'Stem is required').optional(),
  options: z.array(z.string()).length(4, 'Exactly 4 options are required').optional(),
  correctIndex: z.number().int().min(0).max(3, 'correctIndex must be 0, 1, 2, or 3').optional(),
  explanation: z.string().optional(),
  status: z.enum(['draft', 'published']).optional(),
});
