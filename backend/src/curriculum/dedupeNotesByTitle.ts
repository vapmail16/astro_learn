export type NoteDedupeRow = { id: string; title: string; sortOrder: number };

/** Collapse duplicate note titles under one topic (keep first by ascending sortOrder). */
export function dedupeNotesByTitle<T extends NoteDedupeRow>(notes: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const n of notes) {
    if (seen.has(n.title)) {
      continue;
    }
    seen.add(n.title);
    out.push(n);
  }
  return out;
}
