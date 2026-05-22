import React from 'react';
import { render, waitFor, fireEvent, act } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Alert } from 'react-native';
import { StudyNotesListScreen } from '../StudyNotesListScreen';
import { StudyNoteDetailScreen } from '../StudyNoteDetailScreen';
import type { RootStackParamList } from '../../navigation/types';
import { apiClient } from '../../api/client';

jest.mock('../../api/client', () => ({
  apiClient: {
    listNotesForTopic: jest.fn(),
    getStudyNote: jest.fn(),
  },
}));

const Stack = createNativeStackNavigator<RootStackParamList>();

function renderListScreen() {
  return render(
    <NavigationContainer>
      <Stack.Navigator initialRouteName="StudyNotesList">
        <Stack.Screen
          name="StudyNotesList"
          component={StudyNotesListScreen}
          initialParams={{ topicId: 'tid', topicName: 'Angles' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

function renderListToDetailFlow() {
  return render(
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{ headerShown: false }}
        initialRouteName="StudyNotesList"
      >
        <Stack.Screen
          name="StudyNotesList"
          component={StudyNotesListScreen}
          initialParams={{ topicId: 'tid', topicName: 'Angles' }}
        />
        <Stack.Screen name="StudyNoteDetail" component={StudyNoteDetailScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

describe('StudyNotesListScreen', () => {
  let alertSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    alertSpy = jest.spyOn(Alert, 'alert');
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  it('loads notes for the topic', async () => {
    (apiClient.listNotesForTopic as jest.Mock).mockResolvedValue({
      notes: [
        { id: 'n1', title: 'First', sortOrder: 0 },
        { id: 'n2', title: 'Second', sortOrder: 1 },
      ],
    });

    const { getByTestId } = renderListScreen();

    await waitFor(() => {
      expect(apiClient.listNotesForTopic).toHaveBeenCalledWith('tid');
      expect(getByTestId('study-notes-note-n1')).toBeTruthy();
      expect(getByTestId('study-notes-note-n2')).toBeTruthy();
    });
  });

  it('shows empty message when topic has no notes', async () => {
    (apiClient.listNotesForTopic as jest.Mock).mockResolvedValue({ notes: [] });

    const { getByText } = renderListScreen();

    await waitFor(() => {
      expect(getByText(/No notes in this topic yet/)).toBeTruthy();
    });
  });

  it('alerts when notes fail to load', async () => {
    (apiClient.listNotesForTopic as jest.Mock).mockRejectedValue(new Error('Server error'));

    renderListScreen();

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Error', 'Server error');
    });
  });

  it('pull-to-refresh calls listNotesForTopic again', async () => {
    (apiClient.listNotesForTopic as jest.Mock).mockResolvedValue({
      notes: [{ id: 'n1', title: 'First', sortOrder: 0 }],
    });

    const { getByTestId } = renderListScreen();

    await waitFor(() => expect(getByTestId('study-notes-list-flatlist')).toBeTruthy());

    const flatList = getByTestId('study-notes-list-flatlist');
    await act(async () => {
      flatList.props.refreshControl.props.onRefresh();
    });

    await waitFor(() => expect(apiClient.listNotesForTopic).toHaveBeenCalledTimes(2));
  });

  it('opens note detail when a note row is pressed', async () => {
    (apiClient.listNotesForTopic as jest.Mock).mockResolvedValue({
      notes: [{ id: 'n1', title: 'First', sortOrder: 0 }],
    });
    (apiClient.getStudyNote as jest.Mock).mockResolvedValue({
      note: {
        id: 'n1',
        title: 'First',
        sortOrder: 0,
        topicId: 'tid',
        blocks: [{ id: 'b1', type: 'paragraph', text: 'Body text.' }],
      },
    });

    const { getByTestId } = renderListToDetailFlow();

    await waitFor(() => expect(getByTestId('study-notes-note-n1')).toBeTruthy());

    fireEvent.press(getByTestId('study-notes-note-n1'));

    await waitFor(() => {
      expect(apiClient.getStudyNote).toHaveBeenCalledWith('n1');
      expect(getByTestId('study-note-detail')).toBeTruthy();
      expect(getByTestId('note-blocks-viewer')).toBeTruthy();
    });
  });
});
