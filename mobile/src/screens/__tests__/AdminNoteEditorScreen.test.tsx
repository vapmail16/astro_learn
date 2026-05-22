import React from 'react';
import { Alert, Text } from 'react-native';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import { AdminNoteEditorScreen } from '../AdminNoteEditorScreen';
import { apiClient } from '../../api/client';
import type { RootStackParamList } from '../../navigation/types';

jest.mock('../../api/client', () => ({
  apiClient: {
    getStudyNote: jest.fn(),
    createNote: jest.fn(),
    updateNote: jest.fn(),
    deleteNote: jest.fn(),
    uploadFile: jest.fn(),
  },
}));

jest.spyOn(Alert, 'alert');

const Stack = createNativeStackNavigator<RootStackParamList>();

function AdminMcqListLand() {
  return <Text testID="admin-mcq-list-landed">mcqs</Text>;
}

describe('AdminNoteEditorScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates note on save when no noteId', async () => {
    (apiClient.createNote as jest.Mock).mockResolvedValue({
      note: {
        id: 'nid',
        title: 'Hello',
        blocks: [],
        sortOrder: 0,
        topicId: 't1',
      },
    });

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminNoteEditor"
            component={AdminNoteEditorScreen}
            initialParams={{ topicId: 't1', topicName: 'Topic A' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-note-editor'));

    fireEvent.changeText(getByTestId('admin-note-title'), 'Hello');
    fireEvent.press(getByTestId('admin-note-save'));

    await waitFor(() => {
      expect(apiClient.createNote).toHaveBeenCalled();
      const call = (apiClient.createNote as jest.Mock).mock.calls[0];
      expect(call[0]).toBe('t1');
      expect(call[1].title).toBe('Hello');
    });
  });

  it('loads existing note when noteId set', async () => {
    (apiClient.getStudyNote as jest.Mock).mockResolvedValue({
      note: {
        id: 'n1',
        title: 'Existing',
        sortOrder: 2,
        topicId: 't1',
        blocks: [{ id: '00000000-0000-4000-8000-000000000001', type: 'paragraph', text: 'Body' }],
      },
    });

    const { getByTestId, getByDisplayValue } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminNoteEditor"
            component={AdminNoteEditorScreen}
            initialParams={{ topicId: 't1', topicName: 'Topic A', noteId: 'n1' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => {
      expect(apiClient.getStudyNote).toHaveBeenCalledWith('n1');
      expect(getByDisplayValue('Existing')).toBeTruthy();
    });

    expect(getByTestId('admin-note-delete')).toBeTruthy();
  });

  it('uploads image and calls uploadFile when picker returns asset', async () => {
    (apiClient.createNote as jest.Mock).mockResolvedValue({
      note: { id: 'nid', title: 'x', blocks: [], sortOrder: 0, topicId: 't1' },
    });
    (apiClient.uploadFile as jest.Mock).mockResolvedValue({
      upload: {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        mimeType: 'image/jpeg',
        byteSize: 10,
        createdAt: '',
      },
    });

    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///tmp/x.jpg', fileName: 'x.jpg', mimeType: 'image/jpeg' }],
    });

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminNoteEditor"
            component={AdminNoteEditorScreen}
            initialParams={{ topicId: 't1', topicName: 'Topic A' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-note-editor'));

    fireEvent.press(getByTestId('admin-add-image'));

    await waitFor(() => {
      expect(apiClient.uploadFile).toHaveBeenCalled();
    });
  });

  it('updates existing note on save', async () => {
    (apiClient.getStudyNote as jest.Mock).mockResolvedValue({
      note: {
        id: 'n1',
        title: 'Existing',
        sortOrder: 2,
        topicId: 't1',
        blocks: [{ id: '00000000-0000-4000-8000-000000000001', type: 'paragraph', text: 'Body' }],
      },
    });
    (apiClient.updateNote as jest.Mock).mockResolvedValue({
      note: {
        id: 'n1',
        title: 'Updated title',
        sortOrder: 2,
        topicId: 't1',
        blocks: [{ id: '00000000-0000-4000-8000-000000000001', type: 'paragraph', text: 'Body' }],
      },
    });

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminNoteEditor"
            component={AdminNoteEditorScreen}
            initialParams={{ topicId: 't1', topicName: 'Topic A', noteId: 'n1' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-note-editor'));

    fireEvent.changeText(getByTestId('admin-note-title'), 'Updated title');
    fireEvent.press(getByTestId('admin-note-save'));

    await waitFor(() => {
      expect(apiClient.updateNote).toHaveBeenCalledWith(
        'n1',
        expect.objectContaining({ title: 'Updated title' })
      );
    });
  });

  it('alerts when loading a note fails', async () => {
    (apiClient.getStudyNote as jest.Mock).mockRejectedValue(new Error('404'));

    render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminNoteEditor"
            component={AdminNoteEditorScreen}
            initialParams={{ topicId: 't1', topicName: 'Topic A', noteId: 'n1' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Could not load note', expect.any(String));
    });
  });

  it('alerts when saving with an empty title', async () => {
    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminNoteEditor"
            component={AdminNoteEditorScreen}
            initialParams={{ topicId: 't1', topicName: 'Topic A' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-note-editor'));

    fireEvent.press(getByTestId('admin-note-save'));

    expect(Alert.alert).toHaveBeenCalledWith('Title', 'Enter a note title.');
  });

  it('adds a paragraph block', async () => {
    const { getByTestId, getAllByText } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminNoteEditor"
            component={AdminNoteEditorScreen}
            initialParams={{ topicId: 't1', topicName: 'Topic A' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-note-editor'));

    fireEvent.press(getByTestId('admin-add-paragraph'));

    expect(getAllByText('Paragraph').length).toBe(2);
  });

  it('alerts when photo permission is denied', async () => {
    jest.spyOn(ImagePicker, 'requestMediaLibraryPermissionsAsync').mockResolvedValueOnce({
      granted: false,
      status: 'denied',
      canAskAgain: true,
      expires: 'never',
      grantedLimited: false,
    } as ImagePicker.PermissionResponse);

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminNoteEditor"
            component={AdminNoteEditorScreen}
            initialParams={{ topicId: 't1', topicName: 'Topic A' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-note-editor'));

    fireEvent.press(getByTestId('admin-add-image'));

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Permission',
        'Photo library access is needed to attach images.'
      );
    });
  });

  it('alerts when upload fails after picking an image', async () => {
    (apiClient.uploadFile as jest.Mock).mockRejectedValue(new Error('upload failed'));
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///tmp/x.jpg', fileName: 'x.jpg', mimeType: 'image/jpeg' }],
    });

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminNoteEditor"
            component={AdminNoteEditorScreen}
            initialParams={{ topicId: 't1', topicName: 'Topic A' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-note-editor'));

    fireEvent.press(getByTestId('admin-add-image'));

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Image', expect.any(String));
    });
  });

  it('alerts when opening MCQs before the note is saved', async () => {
    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminNoteEditor"
            component={AdminNoteEditorScreen}
            initialParams={{ topicId: 't1', topicName: 'Topic A' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-note-editor'));

    fireEvent.press(getByTestId('admin-note-mcqs'));

    expect(Alert.alert).toHaveBeenCalledWith(
      'Save first',
      'Save the note once so it has an id before editing MCQs.'
    );
  });

  it('navigates to MCQs when the note has an id', async () => {
    (apiClient.getStudyNote as jest.Mock).mockResolvedValue({
      note: {
        id: 'n1',
        title: 'T',
        sortOrder: 0,
        topicId: 't1',
        blocks: [{ id: '00000000-0000-4000-8000-000000000001', type: 'paragraph', text: 'x' }],
      },
    });

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminNoteEditor"
            component={AdminNoteEditorScreen}
            initialParams={{ topicId: 't1', topicName: 'Topic A', noteId: 'n1' }}
          />
          <Stack.Screen name="AdminMcqList" component={AdminMcqListLand} />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-note-editor'));

    fireEvent.press(getByTestId('admin-note-mcqs'));

    await waitFor(() => expect(getByTestId('admin-mcq-list-landed')).toBeTruthy());
  });

  it('does not call upload when the image picker is canceled', async () => {
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValueOnce({
      canceled: true,
      assets: [],
    });

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminNoteEditor"
            component={AdminNoteEditorScreen}
            initialParams={{ topicId: 't1', topicName: 'Topic A' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-note-editor'));

    fireEvent.press(getByTestId('admin-add-image'));

    await waitFor(() => {
      expect(apiClient.uploadFile).not.toHaveBeenCalled();
    });
  });

  it('alerts when createNote fails', async () => {
    (apiClient.createNote as jest.Mock).mockRejectedValue(new Error('denied'));

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminNoteEditor"
            component={AdminNoteEditorScreen}
            initialParams={{ topicId: 't1', topicName: 'Topic A' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-note-editor'));

    fireEvent.changeText(getByTestId('admin-note-title'), 'My note');
    fireEvent.press(getByTestId('admin-note-save'));

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Save failed', expect.any(String));
    });
  });

  it('alerts when updateNote fails', async () => {
    (apiClient.getStudyNote as jest.Mock).mockResolvedValue({
      note: {
        id: 'n1',
        title: 'T',
        sortOrder: 0,
        topicId: 't1',
        blocks: [{ id: '00000000-0000-4000-8000-000000000001', type: 'paragraph', text: 'x' }],
      },
    });
    (apiClient.updateNote as jest.Mock).mockRejectedValue(new Error('denied'));

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminNoteEditor"
            component={AdminNoteEditorScreen}
            initialParams={{ topicId: 't1', topicName: 'Topic A', noteId: 'n1' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-note-editor'));

    fireEvent.press(getByTestId('admin-note-save'));

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Save failed', expect.any(String));
    });
  });

  it('renders image block with caption input', async () => {
    (apiClient.getStudyNote as jest.Mock).mockResolvedValue({
      note: {
        id: 'n1',
        title: 'Fig',
        sortOrder: 0,
        topicId: 't1',
        blocks: [
          {
            id: '00000000-0000-4000-8000-0000000000bb',
            type: 'image',
            uploadId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
            caption: '',
          },
        ],
      },
    });

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminNoteEditor"
            component={AdminNoteEditorScreen}
            initialParams={{ topicId: 't1', topicName: 'Topic A', noteId: 'n1' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() =>
      expect(getByTestId('admin-image-caption-00000000-0000-4000-8000-0000000000bb')).toBeTruthy()
    );

    fireEvent.changeText(
      getByTestId('admin-image-caption-00000000-0000-4000-8000-0000000000bb'),
      'A caption'
    );
  });

  it('alerts when deleteNote fails after confirming', async () => {
    (apiClient.getStudyNote as jest.Mock).mockResolvedValue({
      note: {
        id: 'n1',
        title: 'Del',
        sortOrder: 0,
        topicId: 't1',
        blocks: [{ id: '00000000-0000-4000-8000-000000000001', type: 'paragraph', text: 'x' }],
      },
    });
    (apiClient.deleteNote as jest.Mock).mockRejectedValue(new Error('denied'));

    (Alert.alert as jest.Mock).mockImplementation((title, _message, buttons) => {
      if (title === 'Delete note?') {
        const del = buttons?.find((b: { text?: string }) => b.text === 'Delete');
        void del?.onPress?.();
      }
    });

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminNoteEditor"
            component={AdminNoteEditorScreen}
            initialParams={{ topicId: 't1', topicName: 'Topic A', noteId: 'n1' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-note-delete'));

    fireEvent.press(getByTestId('admin-note-delete'));

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Delete failed', expect.any(String));
    });
  });

  it('deletes note after confirming', async () => {
    (apiClient.getStudyNote as jest.Mock).mockResolvedValue({
      note: {
        id: 'n1',
        title: 'Del',
        sortOrder: 0,
        topicId: 't1',
        blocks: [{ id: '00000000-0000-4000-8000-000000000001', type: 'paragraph', text: 'x' }],
      },
    });
    (apiClient.deleteNote as jest.Mock).mockResolvedValue(undefined);

    (Alert.alert as jest.Mock).mockImplementation((title, _message, buttons) => {
      if (title === 'Delete note?') {
        const del = buttons?.find((b: { text?: string }) => b.text === 'Delete');
        void del?.onPress?.();
      }
    });

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminNoteEditor"
            component={AdminNoteEditorScreen}
            initialParams={{ topicId: 't1', topicName: 'Topic A', noteId: 'n1' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-note-delete'));

    fireEvent.press(getByTestId('admin-note-delete'));

    await waitFor(() => {
      expect(apiClient.deleteNote).toHaveBeenCalledWith('n1');
    });
  });
});
