import { prisma } from '../db/client';

/**
 * Check if an upload is referenced by any non-deleted StudyNote blocks.
 * Implements Option A corpus-linked access control per §3.2.
 */
export async function uploadReferencedByActiveCorpus(uploadId: string): Promise<boolean> {
  const notes = await prisma.studyNote.findMany({
    where: {
      deletedAt: null,
    },
    select: {
      blocks: true,
    },
  });

  for (const note of notes) {
    const blocks = note.blocks as Array<{
      type: string;
      uploadId?: string;
    }>;

    for (const block of blocks) {
      if (block.type === 'image' && block.uploadId === uploadId) {
        return true;
      }
    }
  }

  return false;
}
