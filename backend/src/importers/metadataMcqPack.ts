import { z } from 'zod';

/** One MCQ row from metadata JSON packs (`metadata/*_mcqs.json`). */
export const metadataMcqQuestionSchema = z.object({
  id: z.string().min(1),
  topic: z.string(),
  stem: z.string().min(1),
  options: z.array(z.string().min(1)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  status: z.enum(['draft', 'published']).optional(),
});

export type MetadataMcqQuestion = z.infer<typeof metadataMcqQuestionSchema>;

export const metadataMcqPackSchema = z.object({
  session: z.number().int(),
  sessionTitle: z.string().min(1),
  noteTitle: z.string().min(1),
  version: z.string().optional(),
  sourceFiles: z.array(z.string()).optional(),
  description: z.string().optional(),
  questions: z.array(metadataMcqQuestionSchema).min(1),
});

export type MetadataMcqPack = z.infer<typeof metadataMcqPackSchema>;

export function parseMetadataMcqPack(json: unknown): MetadataMcqPack {
  return metadataMcqPackSchema.parse(json);
}

/** Topic record name derived from pack header (stable across imports). */
export function topicNameFromPack(pack: MetadataMcqPack): string {
  if (pack.session === 0) {
    return `Metadata drills — ${pack.sessionTitle}`;
  }
  return `Session ${pack.session}: ${pack.sessionTitle}`;
}
