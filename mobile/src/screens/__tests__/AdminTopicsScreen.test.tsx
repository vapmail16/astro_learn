import React from 'react';
import { Alert, Text } from 'react-native';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AdminTopicsScreen } from '../AdminTopicsScreen';
import { apiClient } from '../../api/client';
import type { RootStackParamList } from '../../navigation/types';

jest.mock('../../api/client', () => ({
  apiClient: {
    listTopics: jest.fn(),
    createTopic: jest.fn(),
    deleteTopic: jest.fn(),
  },
}));

const Stack = createNativeStackNavigator<RootStackParamList>();

function AdminTopicNotesPlaceholder() {
  return <Text testID="admin-topic-notes-landed">notes</Text>;
}

function renderScreen() {
  return render(
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="AdminTopics" component={AdminTopicsScreen} />
        <Stack.Screen name="AdminTopicNotes" component={AdminTopicNotesPlaceholder} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

describe('AdminTopicsScreen', () => {
  const alertSpy = jest.spyOn(Alert, 'alert');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('loads and lists topics', async () => {
    (apiClient.listTopics as jest.Mock).mockResolvedValue({
      topics: [
        { id: 't1', name: 'Introduction' },
        { id: 't2', name: 'Planets' },
      ],
    });

    const { getByTestId, getByText, queryByTestId } = renderScreen();

    await waitFor(() => {
      expect(apiClient.listTopics).toHaveBeenCalled();
      expect(getByTestId('admin-topic-open-t1')).toBeTruthy();
      expect(getByText('Introduction')).toBeTruthy();
    });
    expect(queryByTestId('admin-topic-id-hint-t1')).toBeNull();
  });

  it('shows short id hints when duplicate topic names exist', async () => {
    (apiClient.listTopics as jest.Mock).mockResolvedValue({
      topics: [
        { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', name: 'Introduction to Astrology' },
        { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', name: 'Introduction to Astrology' },
        { id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', name: 'Other' },
      ],
    });

    const { getByTestId, queryByTestId } = renderScreen();

    await waitFor(() => getByTestId('admin-topics-screen'));

    expect(getByTestId('admin-topic-id-hint-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')).toHaveTextContent(
      'id aaaaaaaa…'
    );
    expect(getByTestId('admin-topic-id-hint-bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')).toHaveTextContent(
      'id bbbbbbbb…'
    );
    expect(queryByTestId('admin-topic-id-hint-cccccccc-cccc-4ccc-8ccc-cccccccccccc')).toBeNull();
  });

  it('hides system and metadata topics in admin manage content list', async () => {
    (apiClient.listTopics as jest.Mock).mockResolvedValue({
      topics: [
        { id: 'keep-1', name: 'Introduction to Astrology' },
        { id: 'hide-1', name: 'Session 1: Introduction to Astrology' },
        {
          id: 'hide-2',
          name: 'Metadata drills — Metadata Drills — Planets & Nakshatras (Sequences, Lords, Durations)',
        },
        { id: 'hide-3', name: 'Practice Topic' },
      ],
    });

    const { getByTestId, queryByTestId } = renderScreen();

    await waitFor(() => expect(getByTestId('admin-topic-open-keep-1')).toBeTruthy());
    expect(queryByTestId('admin-topic-open-hide-1')).toBeNull();
    expect(queryByTestId('admin-topic-open-hide-2')).toBeNull();
    expect(queryByTestId('admin-topic-open-hide-3')).toBeNull();
  });

  it('creates topic from input', async () => {
    (apiClient.listTopics as jest.Mock)
      .mockResolvedValueOnce({ topics: [] })
      .mockResolvedValueOnce({ topics: [{ id: 'n', name: 'New Topic' }] });
    (apiClient.createTopic as jest.Mock).mockResolvedValue({
      topic: { id: 'n', name: 'New Topic' },
    });

    const { getByTestId } = renderScreen();

    await waitFor(() => getByTestId('admin-topics-screen'));

    fireEvent.changeText(getByTestId('admin-new-topic-input'), 'New Topic');
    fireEvent.press(getByTestId('admin-create-topic'));

    await waitFor(() => {
      expect(apiClient.createTopic).toHaveBeenCalledWith({ name: 'New Topic' });
      expect(apiClient.listTopics).toHaveBeenCalledTimes(2);
    });
  });

  it('does not create a duplicate topic name (case/space-insensitive)', async () => {
    (apiClient.listTopics as jest.Mock).mockResolvedValue({
      topics: [{ id: 't1', name: 'Introduction to Astrology' }],
    });

    const { getByTestId } = renderScreen();

    await waitFor(() => getByTestId('admin-topics-screen'));

    fireEvent.changeText(getByTestId('admin-new-topic-input'), '  introduction   TO  astrology  ');
    fireEvent.press(getByTestId('admin-create-topic'));

    expect(apiClient.createTopic).not.toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledWith('Topic exists', 'A topic with this name already exists.');
  });

  it('confirm topic delete calls deleteTopic and reloads', async () => {
    (apiClient.listTopics as jest.Mock)
      .mockResolvedValueOnce({
        topics: [{ id: 't1', name: 'Trash topic' }],
      })
      .mockResolvedValueOnce({ topics: [] });
    (apiClient.deleteTopic as jest.Mock).mockResolvedValue(undefined);

    (Alert.alert as jest.Mock).mockImplementationOnce((title: string, _msg: string, buttons) => {
      if (title === 'Delete entire topic?') {
        const delBtn = buttons?.find((b: { text: string }) => b.text === 'Delete');
        delBtn?.onPress?.();
      }
    });

    const { getByTestId } = renderScreen();

    await waitFor(() => getByTestId('admin-topic-del-t1'));
    fireEvent.press(getByTestId('admin-topic-del-t1'));

    await waitFor(() => {
      expect(apiClient.deleteTopic).toHaveBeenCalledWith('t1');
      expect(apiClient.listTopics).toHaveBeenCalledTimes(2);
    });
  });

  it('navigates to topic notes when a topic row is pressed', async () => {
    (apiClient.listTopics as jest.Mock).mockResolvedValue({
      topics: [{ id: 't1', name: 'Introduction' }],
    });

    const { getByTestId } = renderScreen();

    await waitFor(() => getByTestId('admin-topic-open-t1'));
    fireEvent.press(getByTestId('admin-topic-open-t1'));

    await waitFor(() => expect(getByTestId('admin-topic-notes-landed')).toBeTruthy());
  });

  it('alerts when listTopics fails', async () => {
    (apiClient.listTopics as jest.Mock).mockRejectedValue(new Error('offline'));

    renderScreen();

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Could not load topics', expect.any(String));
    });
  });

  it('alerts when creating topic with an empty name', async () => {
    (apiClient.listTopics as jest.Mock).mockResolvedValue({ topics: [] });

    const { getByTestId } = renderScreen();

    await waitFor(() => getByTestId('admin-topics-screen'));

    fireEvent.press(getByTestId('admin-create-topic'));

    expect(alertSpy).toHaveBeenCalledWith('Topic name', 'Enter a name for the new topic.');
  });

  it('alerts when createTopic fails', async () => {
    (apiClient.listTopics as jest.Mock).mockResolvedValue({ topics: [] });
    (apiClient.createTopic as jest.Mock).mockRejectedValue(new Error('denied'));

    const { getByTestId } = renderScreen();

    await waitFor(() => getByTestId('admin-topics-screen'));

    fireEvent.changeText(getByTestId('admin-new-topic-input'), 'X');
    fireEvent.press(getByTestId('admin-create-topic'));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Create failed', expect.any(String));
    });
  });
});
