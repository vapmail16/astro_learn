import { notePreviewFromBlocks } from '../notePreview';

describe('notePreviewFromBlocks', () => {
  it('returns null for non-array blocks', () => {
    expect(notePreviewFromBlocks(null)).toBeNull();
    expect(notePreviewFromBlocks(undefined)).toBeNull();
    expect(notePreviewFromBlocks({})).toBeNull();
  });

  it('returns null when there are only non-paragraph blocks', () => {
    expect(
      notePreviewFromBlocks([
        {
          id: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',
          type: 'image',
          uploadId: 'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',
        },
      ])
    ).toBeNull();
  });

  it('extracts trimmed paragraph text', () => {
    expect(
      notePreviewFromBlocks([
        {
          id: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',
          type: 'paragraph',
          text: '  First idea. ',
        },
        {
          id: 'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',
          type: 'paragraph',
          text: 'Second idea.',
        },
      ])
    ).toBe('First idea. Second idea.');
  });

  it('truncates long previews', () => {
    const longText = 'x'.repeat(400);
    const preview = notePreviewFromBlocks([
      {
        id: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',
        type: 'paragraph',
        text: longText,
      },
    ]);
    expect(preview).toHaveLength(280);
    expect(preview?.endsWith('…')).toBe(true);
  });

  it('skips invalid blocks and empty paragraph text', () => {
    expect(
      notePreviewFromBlocks([
        null,
        {},
        { type: 'image', uploadId: 'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb' },
        { id: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa', type: 'paragraph', text: '   ' },
      ] as never[])
    ).toBeNull();
  });

  it('skips paragraph when text property is not a string', () => {
    expect(
      notePreviewFromBlocks([
        {
          id: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',
          type: 'paragraph',
          text: 42,
        },
      ] as never)
    ).toBeNull();
  });

  it('stops early when accumulated preview budget is reached', () => {
    const p1 = 'a'.repeat(50);
    const p2 = 'b'.repeat(400);
    const preview = notePreviewFromBlocks([
      {
        id: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',
        type: 'paragraph',
        text: p1,
      },
      {
        id: 'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',
        type: 'paragraph',
        text: p2,
      },
    ]);
    expect(preview).toHaveLength(280);
    expect(preview?.endsWith('…')).toBe(true);
  });
});
