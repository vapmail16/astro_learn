import { parseStudyNoteBlocks } from '../studyNoteBlocks';

describe('parseStudyNoteBlocks', () => {
  it('returns empty array for non-array input', () => {
    expect(parseStudyNoteBlocks(null)).toEqual([]);
    expect(parseStudyNoteBlocks({})).toEqual([]);
  });

  it('skips non-object entries inside arrays', () => {
    expect(parseStudyNoteBlocks([null, 'not-object', 42])).toEqual([]);
  });

  it('parses paragraph and image blocks', () => {
    const blocks = parseStudyNoteBlocks([
      {
        id: '00000000-0000-0000-0000-000000000001',
        type: 'paragraph',
        text: 'Hello',
      },
      {
        id: '00000000-0000-0000-0000-000000000002',
        type: 'image',
        uploadId: '00000000-0000-0000-0000-000000000003',
        caption: 'Fig 1',
      },
      { invalid: true },
    ]);

    expect(blocks).toEqual([
      {
        id: '00000000-0000-0000-0000-000000000001',
        type: 'paragraph',
        text: 'Hello',
      },
      {
        id: '00000000-0000-0000-0000-000000000002',
        type: 'image',
        uploadId: '00000000-0000-0000-0000-000000000003',
        caption: 'Fig 1',
      },
    ]);
  });

  it('skips blocks when id is not a string', () => {
    expect(
      parseStudyNoteBlocks([
        { id: 123, type: 'paragraph', text: 'x' },
      ])
    ).toEqual([]);
  });

  it('parses image block when caption is absent or not a string', () => {
    expect(
      parseStudyNoteBlocks([
        { id: 'i1', type: 'image', uploadId: 'u1' },
        { id: 'i2', type: 'image', uploadId: 'u2', caption: 99 },
      ])
    ).toEqual([
      { id: 'i1', type: 'image', uploadId: 'u1', caption: undefined },
      { id: 'i2', type: 'image', uploadId: 'u2', caption: undefined },
    ]);
  });
});
