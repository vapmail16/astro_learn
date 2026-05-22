import { z } from 'zod';

export const createTopicSchema = z.object({
  name: z.string().trim().min(1, 'Topic name is required'),
});

export const createNoteSchema = z.object({
  title: z.string().min(1, 'Note title is required'),
  blocks: z.array(
    z.discriminatedUnion('type', [
      z.object({
        id: z.string().uuid('Block ID must be a valid UUID'),
        type: z.literal('paragraph'),
        text: z.string(),
      }),
      z.object({
        id: z.string().uuid('Block ID must be a valid UUID'),
        type: z.literal('image'),
        uploadId: z.string().uuid('Upload ID must be a valid UUID'),
        caption: z.string().optional(),
      }),
    ])
  ),
  sortOrder: z.number().int().nonnegative().optional(),
});

export const updateNoteSchema = z.object({
  title: z.string().min(1, 'Note title is required').optional(),
  blocks: z.array(
    z.discriminatedUnion('type', [
      z.object({
        id: z.string().uuid('Block ID must be a valid UUID'),
        type: z.literal('paragraph'),
        text: z.string(),
      }),
      z.object({
        id: z.string().uuid('Block ID must be a valid UUID'),
        type: z.literal('image'),
        uploadId: z.string().uuid('Upload ID must be a valid UUID'),
        caption: z.string().optional(),
      }),
    ])
  ).optional(),
  sortOrder: z.number().int().nonnegative().optional(),
});
