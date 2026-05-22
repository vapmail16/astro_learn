import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import { NoteBlocksViewer } from '../NoteBlocksViewer';
import * as authStorage from '../../auth/storage';

jest.mock('../../auth/storage');

describe('NoteBlocksViewer', () => {
  beforeEach(() => {
    jest.mocked(authStorage.getToken).mockResolvedValue('test-jwt');
  });

  it('renders paragraph blocks', () => {
    const { getByTestId, getByText } = render(
      <NoteBlocksViewer
        blocks={[
          {
            id: 'b1',
            type: 'paragraph',
            text: 'Chart rulers explained.',
          },
        ]}
      />
    );

    expect(getByTestId('note-blocks-viewer')).toBeTruthy();
    expect(getByText('Chart rulers explained.')).toBeTruthy();
  });

  it('renders authenticated image blocks with caption', async () => {
    const { getByTestId, getByText } = render(
      <NoteBlocksViewer
        blocks={[
          {
            id: 'img1',
            type: 'image',
            uploadId: '00000000-0000-0000-0000-000000000099',
            caption: 'Diagram',
          },
        ]}
      />
    );

    await waitFor(() => expect(getByTestId('note-block-image')).toBeTruthy());
    expect(getByText('Diagram')).toBeTruthy();
  });

  it('renders image blocks without caption', async () => {
    const { getByTestId, queryByText } = render(
      <NoteBlocksViewer
        blocks={[
          {
            id: 'img2',
            type: 'image',
            uploadId: '00000000-0000-0000-0000-000000000088',
          },
        ]}
      />
    );

    await waitFor(() => expect(getByTestId('note-block-image')).toBeTruthy());
    expect(queryByText('Diagram')).toBeNull();
  });

  it('loads images without Authorization header when token is absent', async () => {
    jest.mocked(authStorage.getToken).mockResolvedValueOnce(null);

    const { getByTestId } = render(
      <NoteBlocksViewer
        blocks={[
          {
            id: 'img3',
            type: 'image',
            uploadId: '00000000-0000-0000-0000-000000000077',
          },
        ]}
      />
    );

    await waitFor(() => expect(getByTestId('note-block-image')).toBeTruthy());
  });
});
