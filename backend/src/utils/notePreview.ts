const MAX_NOTE_PREVIEW_CHARS = 280;

/**
 * Learner-safe excerpt from CMS note blocks (paragraph text only; no uploads).
 */
export function notePreviewFromBlocks(blocks: unknown): string | null {
  if (!Array.isArray(blocks)) {
    return null;
  }

  const parts: string[] = [];
  let total = 0;

  for (const block of blocks) {
    if (!block || typeof block !== 'object' || !('type' in block)) {
      continue;
    }
    if ((block as { type: unknown }).type !== 'paragraph') {
      continue;
    }
    const text =
      'text' in block && typeof (block as { text: unknown }).text === 'string'
        ? (block as { text: string }).text.trim()
        : '';
    if (!text) {
      continue;
    }
    parts.push(text);
    total += text.length + 1;
    if (total >= MAX_NOTE_PREVIEW_CHARS) {
      break;
    }
  }

  const joined = parts.join(' ').trim();
  if (!joined) {
    return null;
  }
  return joined.length > MAX_NOTE_PREVIEW_CHARS
    ? `${joined.slice(0, MAX_NOTE_PREVIEW_CHARS - 1)}…`
    : joined;
}
