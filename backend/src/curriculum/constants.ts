import { v5 as uuidv5 } from 'uuid';

/** Display name for the seeded topic that holds `session_notes/` content. */
export const CURRICULUM_TOPIC_NAME = 'Introduction to Astrology';

/** Namespace UUID — deterministic IDs for idempotent curriculum seeding. */
const CURRICULUM_ID_NS = 'a3476216-9519-45f8-a75f-c74b89fc235d';

export const CURRICULUM_TOPIC_ID = uuidv5('astro-learn:curriculum-topic', CURRICULUM_ID_NS);

export function curriculumSessionNoteId(sessionOrdinal: number): string {
  return uuidv5(`astro-learn:curriculum-note:${sessionOrdinal}`, CURRICULUM_ID_NS);
}
