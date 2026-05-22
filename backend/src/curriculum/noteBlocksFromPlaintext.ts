/** Build storage-shaped note blocks from plain session_notes prose (paragraph split). */
export function noteBlocksFromPlaintext(raw: string): Array<{ id: string; type: 'paragraph'; text: string }> {
  const normalized = raw.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return [];
  }

  const chunks = normalized
    .split(/\n\n+/)
    .map((c) => c.trim())
    .filter(Boolean);

  return chunks.map((text, i) => ({
    id: `p-${i}`,
    type: 'paragraph' as const,
    text,
  }));
}
