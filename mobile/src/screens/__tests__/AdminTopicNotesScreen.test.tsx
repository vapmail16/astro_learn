import React from 'react';
import { Text } from 'react-native';
import { Alert } from 'react-native';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AdminTopicNotesScreen } from '../AdminTopicNotesScreen';
import { apiClient } from '../../api/client';
import type { RootStackParamList } from '../../navigation/types';

jest.mock('../../api/client', () => ({
  apiClient: {
    listNotesForTopic: jest.fn(),
    deleteNote: jest.fn(),
  },
}));

const Stack = createNativeStackNavigator<RootStackParamList>();

function AdminNoteEditorPlaceholder() {
  return <Text testID="admin-note-editor-landed">editor</Text>;
}

describe('AdminTopicNotesScreen', () => {
  const alertSpy = jest.spyOn(Alert, 'alert');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lists notes and navigates to new note editor', async () => {
    (apiClient.listNotesForTopic as jest.Mock).mockResolvedValue({
      notes: [{ id: 'n1', title: 'Session 1', sortOrder: 0 }],
    });

    const { getByTestId, getByText } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminTopicNotes"
            component={AdminTopicNotesScreen}
            initialParams={{ topicId: 'tid', topicName: 'Intro' }}
          />
          <Stack.Screen name="AdminNoteEditor" component={AdminNoteEditorPlaceholder} />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => {
      expect(getByText('Session 1')).toBeTruthy();
    });

    expect(apiClient.listNotesForTopic).toHaveBeenCalledWith('tid');
    fireEvent.press(getByTestId('admin-new-note'));
    await waitFor(() => expect(getByTestId('admin-note-editor-landed')).toBeTruthy());
  });

  it('opens existing note when a row is pressed', async () => {
    (apiClient.listNotesForTopic as jest.Mock).mockResolvedValue({
      notes: [{ id: 'n1', title: 'Session 1', sortOrder: 0 }],
    });

    const { getByTestId, getByText } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminTopicNotes"
            component={AdminTopicNotesScreen}
            initialParams={{ topicId: 'tid', topicName: 'Intro' }}
          />
          <Stack.Screen name="AdminNoteEditor" component={AdminNoteEditorPlaceholder} />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => expect(getByText('Session 1')).toBeTruthy());

    fireEvent.press(getByTestId('admin-note-open-n1'));

    await waitFor(() => expect(getByTestId('admin-note-editor-landed')).toBeTruthy());
  });

  it('confirm delete calls deleteNote and reloads the list', async () => {
    (apiClient.listNotesForTopic as jest.Mock)
      .mockResolvedValueOnce({
        notes: [{ id: 'n1', title: 'Session 1', sortOrder: 0 }],
      })
      .mockResolvedValueOnce({ notes: [] });
    (apiClient.deleteNote as jest.Mock).mockResolvedValue(undefined);

    (Alert.alert as jest.Mock).mockImplementation((_title, _message, buttons) => {
      const delBtn = buttons?.find((b: { text: string }) => b.text === 'Delete');
      delBtn?.onPress?.();
    });

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminTopicNotes"
            component={AdminTopicNotesScreen}
            initialParams={{ topicId: 'tid', topicName: 'Intro' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-note-del-n1'));
    fireEvent.press(getByTestId('admin-note-del-n1'));

    await waitFor(() => {
      expect(apiClient.deleteNote).toHaveBeenCalledWith('n1');
      expect(apiClient.listNotesForTopic).toHaveBeenCalledTimes(2);
    });
  });

  it('alerts when listNotesForTopic fails', async () => {
    (apiClient.listNotesForTopic as jest.Mock).mockRejectedValue(new Error('offline'));

    render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminTopicNotes"
            component={AdminTopicNotesScreen}
            initialParams={{ topicId: 'tid', topicName: 'Intro' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Could not load notes', expect.any(String));
    });
  });
});
