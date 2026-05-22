import { z } from 'zod';

// POST /practice/main/start-or-resume
export const startOrResumeSchema = z.object({
  scope: z.object({
    topicId: z.string().uuid().optional(),
  }),
  /** When true, discard the saved cycle for this scope and build a fresh shuffle from the current published pool. */
  forceNewCycle: z.boolean().optional(),
});

// POST /practice/main/submit
export const submitSchema = z.object({
  cycleId: z.string().uuid(),
  questionId: z.string().uuid(),
  chosenIndex: z.number().int().min(0).max(3),
  clientAttemptId: z.string().uuid(),
  startedAtMs: z.number().int().positive().optional(),
});

// POST /practice/revision/next
export const revisionNextSchema = z.object({
  topicId: z.string().uuid().optional(),
});

// POST /practice/revision/submit
export const revisionSubmitSchema = z.object({
  questionId: z.string().uuid(),
  chosenIndex: z.number().int().min(0).max(3),
});
