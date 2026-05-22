import React from 'react';
import { render, waitFor, act } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Alert } from 'react-native';
import { StudyNoteDetailScreen } from '../StudyNoteDetailScreen';
import type { RootStackParamList } from '../../navigation/types';
import { apiClient } from '../../api/client';

jest.mock('../../api/client', () => ({
  apiClient: {
    getStudyNote: jest.fn(),
  },
}));

const Stack = createNativeStackNavigator<RootStackParamList>();

function renderDetailScreen() {
  return render(
    <NavigationContainer>
      <Stack.Navigator initialRouteName="StudyNoteDetail">
        <Stack.Screen
          name="StudyNoteDetail"
          component={StudyNoteDetailScreen}
          initialParams={{ noteId: 'note-1' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

describe('StudyNoteDetailScreen', () => {
  let alertSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    alertSpy = jest.spyOn(Alert, 'alert');
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  it('shows loading then renders blocks', async () => {
    (apiClient.getStudyNote as jest.Mock).mockResolvedValue({
      note: {
        id: 'note-1',
        title: 'Angles',
        sortOrder: 0,
        topicId: 'tid',
        blocks: [{ id: 'b1', type: 'paragraph', text: 'Important detail.' }],
      },
    });

    const { getByTestId, queryByTestId } = renderDetailScreen();

    expect(getByTestId('study-note-detail-loading')).toBeTruthy();

    await waitFor(() => {
      expect(apiClient.getStudyNote).toHaveBeenCalledWith('note-1');
      expect(queryByTestId('study-note-detail-loading')).toBeNull();
      expect(getByTestId('study-note-detail')).toBeTruthy();
      expect(getByTestId('note-blocks-viewer')).toBeTruthy();
    });
  });

  it('shows helper copy when note has no readable blocks', async () => {
    (apiClient.getStudyNote as jest.Mock).mockResolvedValue({
      note: {
        id: 'note-1',
        title: 'Empty',
        sortOrder: 0,
        topicId: 'tid',
        blocks: [],
      },
    });

    const { getByText } = renderDetailScreen();

    await waitFor(() => {
      expect(getByText(/no readable blocks yet/)).toBeTruthy();
    });
  });

  it('alerts when note fails to load', async () => {
    (apiClient.getStudyNote as jest.Mock).mockRejectedValue(new Error('Missing'));

    renderDetailScreen();

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Error', 'Missing');
    });
  });

  it('does not update state after unmount when fetch resolves', async () => {
    let resolveFetch!: (value: unknown) => void;
    (apiClient.getStudyNote as jest.Mock).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        })
    );

    const { unmount, getByTestId } = renderDetailScreen();

    expect(getByTestId('study-note-detail-loading')).toBeTruthy();
    unmount();

    resolveFetch({
      note: {
        id: 'note-1',
        title: 'Late title',
        sortOrder: 0,
        topicId: 'tid',
        blocks: [{ id: 'b1', type: 'paragraph', text: 'Late body.' }],
      },
    });

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('does not alert after unmount when fetch rejects', async () => {
    let rejectFetch!: (reason?: unknown) => void;
    (apiClient.getStudyNote as jest.Mock).mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectFetch = reject;
        })
    );

    const { unmount } = renderDetailScreen();
    unmount();

    rejectFetch(new Error('Missing'));

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(alertSpy).not.toHaveBeenCalled();
  });
});
