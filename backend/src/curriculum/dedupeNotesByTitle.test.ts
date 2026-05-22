import { dedupeNotesByTitle } from './dedupeNotesByTitle';

describe('dedupeNotesByTitle', () => {
  it('keeps first occurrence per title in sortOrder order', () => {
    const notes = [
      { id: '1', title: 'Same', sortOrder: 0 },
      { id: '2', title: 'Same', sortOrder: 1 },
      { id: '3', title: 'Unique', sortOrder: 2 },
    ];
    expect(dedupeNotesByTitle(notes)).toEqual([
      { id: '1', title: 'Same', sortOrder: 0 },
      { id: '3', title: 'Unique', sortOrder: 2 },
    ]);
  });
});
