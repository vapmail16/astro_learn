import React from 'react';
import { render, waitFor, fireEvent, act } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Alert } from 'react-native';
import { StudyNotesTopicsScreen } from '../StudyNotesTopicsScreen';
import { StudyNotesListScreen } from '../StudyNotesListScreen';
import type { RootStackParamList } from '../../navigation/types';
import { apiClient } from '../../api/client';

jest.mock('../../api/client', () => ({
  apiClient: {
    listTopics: jest.fn(),
    listNotesForTopic: jest.fn(),
  },
}));

const Stack = createNativeStackNavigator<RootStackParamList>();

function renderTopicsScreen() {
  return render(
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="StudyNotesTopics" component={StudyNotesTopicsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

function renderTopicsToListFlow() {
  return render(
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{ headerShown: false }}
        initialRouteName="StudyNotesTopics"
      >
        <Stack.Screen name="StudyNotesTopics" component={StudyNotesTopicsScreen} />
        <Stack.Screen name="StudyNotesList" component={StudyNotesListScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

describe('StudyNotesTopicsScreen', () => {
  let alertSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    alertSpy = jest.spyOn(Alert, 'alert');
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  it('loads topics and lists them', async () => {
    (apiClient.listTopics as jest.Mock).mockResolvedValue({
      topics: [
        { id: 'topic-a', name: 'Houses' },
        { id: 'topic-b', name: 'Aspects' },
      ],
    });

    const { getByTestId } = renderTopicsScreen();

    await waitFor(() => {
      expect(apiClient.listTopics).toHaveBeenCalled();
      expect(getByTestId('study-notes-topic-topic-a')).toBeTruthy();
      expect(getByTestId('study-notes-topic-topic-b')).toBeTruthy();
    });
  });

  it('hides system and MCQ-metadata topics from Study notes list', async () => {
    (apiClient.listTopics as jest.Mock).mockResolvedValue({
      topics: [
        { id: 'topic-intro', name: 'Introduction to Astrology' },
        { id: 'topic-session-1', name: 'Session 1: Introduction to Astrology' },
        {
          id: 'topic-md',
          name: 'Metadata drills — Metadata Drills — Planets & Nakshatras (Sequences, Lords, Durations)',
        },
        { id: 'topic-practice', name: 'Practice Topic' },
      ],
    });

    const { getByTestId, queryByTestId } = renderTopicsScreen();

    await waitFor(() => {
      expect(getByTestId('study-notes-topic-topic-intro')).toBeTruthy();
    });

    expect(queryByTestId('study-notes-topic-topic-session-1')).toBeNull();
    expect(queryByTestId('study-notes-topic-topic-md')).toBeNull();
    expect(queryByTestId('study-notes-topic-topic-practice')).toBeNull();
  });

  it('shows empty message when no topics', async () => {
    (apiClient.listTopics as jest.Mock).mockResolvedValue({ topics: [] });

    const { getByText } = renderTopicsScreen();

    await waitFor(() => {
      expect(getByText(/No topics yet/)).toBeTruthy();
    });
  });

  it('alerts when topic list fails', async () => {
    (apiClient.listTopics as jest.Mock).mockRejectedValue(new Error('Offline'));

    renderTopicsScreen();

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Error', 'Offline');
    });
  });

  it('pull-to-refresh calls listTopics again', async () => {
    (apiClient.listTopics as jest.Mock).mockResolvedValue({
      topics: [{ id: 'topic-a', name: 'Houses' }],
    });

    const { getByTestId } = renderTopicsScreen();

    await waitFor(() => expect(getByTestId('study-notes-topics-flatlist')).toBeTruthy());

    const flatList = getByTestId('study-notes-topics-flatlist');
    await act(async () => {
      flatList.props.refreshControl.props.onRefresh();
    });

    await waitFor(() => expect(apiClient.listTopics).toHaveBeenCalledTimes(2));
  });

  it('navigates to topic notes list when a topic row is pressed', async () => {
    (apiClient.listTopics as jest.Mock).mockResolvedValue({
      topics: [{ id: 'topic-a', name: 'Houses' }],
    });
    (apiClient.listNotesForTopic as jest.Mock).mockResolvedValue({
      notes: [{ id: 'note-1', title: 'Introduction', sortOrder: 0 }],
    });

    const { getByTestId } = renderTopicsToListFlow();

    await waitFor(() => expect(getByTestId('study-notes-topic-topic-a')).toBeTruthy());

    fireEvent.press(getByTestId('study-notes-topic-topic-a'));

    await waitFor(() => {
      expect(apiClient.listNotesForTopic).toHaveBeenCalledWith('topic-a');
      expect(getByTestId('study-notes-note-note-1')).toBeTruthy();
    });
  });
});
