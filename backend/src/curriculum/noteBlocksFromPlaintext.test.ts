import { noteBlocksFromPlaintext } from './noteBlocksFromPlaintext';

describe('noteBlocksFromPlaintext', () => {
  it('returns empty array for whitespace-only input', () => {
    expect(noteBlocksFromPlaintext('   \n\n  ')).toEqual([]);
  });

  it('splits paragraphs on blank lines', () => {
    expect(noteBlocksFromPlaintext('First para.\n\nSecond para.')).toEqual([
      { id: 'p-0', type: 'paragraph', text: 'First para.' },
      { id: 'p-1', type: 'paragraph', text: 'Second para.' },
    ]);
  });

  it('normalizes CRLF before splitting', () => {
    expect(noteBlocksFromPlaintext('A\r\n\r\nB')).toEqual([
      { id: 'p-0', type: 'paragraph', text: 'A' },
      { id: 'p-1', type: 'paragraph', text: 'B' },
    ]);
  });

  it('assigns sequential paragraph ids', () => {
    const blocks = noteBlocksFromPlaintext('One\n\nTwo\n\nThree');
    expect(blocks.map((b) => b.id)).toEqual(['p-0', 'p-1', 'p-2']);
  });
});
