import type { McqPayload } from '../types/api';

export function buildMockMcq(
  fields: Pick<McqPayload, 'id' | 'noteId' | 'stem' | 'options'> &
    Partial<Omit<McqPayload, 'id' | 'noteId' | 'stem' | 'options'>>
): McqPayload {
  return {
    shuffleSeed: null,
    noteTitle: 'Test note',
    topicName: 'Test topic',
    notePreview: null,
    ...fields,
  };
}
