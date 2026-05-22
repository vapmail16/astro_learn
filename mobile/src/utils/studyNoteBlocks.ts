import type { StudyNoteBlock } from '../types/api';

/** Normalize JSON blocks from GET /api/notes/:id into typed blocks (skip malformed entries). */
export function parseStudyNoteBlocks(raw: unknown): StudyNoteBlock[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const out: StudyNoteBlock[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const o = item as Record<string, unknown>;
    const id = o.id;
    const type = o.type;

    if (typeof id !== 'string') {
      continue;
    }

    if (type === 'paragraph' && typeof o.text === 'string') {
      out.push({ id, type: 'paragraph', text: o.text });
      continue;
    }

    if (type === 'image' && typeof o.uploadId === 'string') {
      out.push({
        id,
        type: 'image',
        uploadId: o.uploadId,
        caption: typeof o.caption === 'string' ? o.caption : undefined,
      });
    }
  }

  return out;
}
