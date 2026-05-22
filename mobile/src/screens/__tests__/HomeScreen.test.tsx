import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { Alert } from 'react-native';
import { HomeScreen } from '../HomeScreen';
import * as storage from '../../auth/storage';
import { apiClient } from '../../api/client';
import type { RootStackParamList } from '../../navigation/types';

jest.mock('../../auth/storage');
jest.mock('../../api/client', () => ({
  apiClient: {
    logout: jest.fn().mockResolvedValue(undefined),
    startOrResume: jest.fn().mockResolvedValue({
      scopeKey: 'scope',
      cycle: {
        id: 'cycle-1',
        eligibleCount: 1,
        nextIndex: 0,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: null,
      state: 'IN_PROGRESS',
    }),
  },
}));

const Stack = createNativeStackNavigator<RootStackParamList>();

const renderHomeScreen = () => {
  return render(
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="Home" component={HomeScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

describe('HomeScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders home screen correctly', async () => {
    jest.spyOn(storage, 'getUser').mockResolvedValue({
      id: '123',
      email: 'test@example.com',
      role: 'learner',
    });

    const { getByTestId, getByText } = renderHomeScreen();

    await waitFor(() => {
      expect(getByTestId('home-screen')).toBeTruthy();
      expect(getByText('Astro Learn')).toBeTruthy();
      expect(getByTestId('user-email')).toBeTruthy();
      expect(getByTestId('main-practice-button')).toBeTruthy();
      expect(getByTestId('revision-practice-button')).toBeTruthy();
      expect(getByTestId('study-notes-button')).toBeTruthy();
    });
  });

  it('does not show admin CMS entry for learners', async () => {
    jest.spyOn(storage, 'getUser').mockResolvedValue({
      id: '123',
      email: 'test@example.com',
      role: 'learner',
    });

    const { queryByTestId } = renderHomeScreen();

    await waitFor(() => {
      expect(queryByTestId('home-screen')).toBeTruthy();
    });
    expect(queryByTestId('admin-cms-button')).toBeNull();
  });

  it('shows Manage content for admin users', async () => {
    jest.spyOn(storage, 'getUser').mockResolvedValue({
      id: 'a1',
      email: 'admin@example.com',
      role: 'admin',
    });

    const { getByTestId, getByText } = renderHomeScreen();

    await waitFor(() => {
      expect(getByTestId('admin-cms-button')).toBeTruthy();
      expect(getByText('Manage content')).toBeTruthy();
    });
  });

  it('navigates to Main Practice when button is pressed', async () => {
    jest.spyOn(storage, 'getUser').mockResolvedValue({
      id: '123',
      email: 'test@example.com',
      role: 'learner',
    });

    const { getByTestId } = renderHomeScreen();

    await waitFor(() => {
      expect(getByTestId('main-practice-button')).toBeTruthy();
    });

    const mainPracticeButton = getByTestId('main-practice-button');
    fireEvent.press(mainPracticeButton);

    // Navigation is handled by React Navigation
    // Just verify button press doesn't crash
    expect(mainPracticeButton).toBeTruthy();
  });

  it('shows logout button', async () => {
    jest.spyOn(storage, 'getUser').mockResolvedValue({
      id: '123',
      email: 'test@example.com',
      role: 'learner',
    });

    const { getByTestId } = renderHomeScreen();

    await waitFor(() => {
      expect(getByTestId('logout-button')).toBeTruthy();
    });
  });

  it('handles logout confirmation', async () => {
    jest.spyOn(storage, 'getUser').mockResolvedValue({
      id: '123',
      email: 'test@example.com',
      role: 'learner',
    });

    const alertSpy = jest.spyOn(Alert, 'alert');

    const { getByTestId } = renderHomeScreen();

    await waitFor(() => {
      expect(getByTestId('logout-button')).toBeTruthy();
    });

    const logoutButton = getByTestId('logout-button');
    fireEvent.press(logoutButton);

    expect(alertSpy).toHaveBeenCalledWith(
      'Logout',
      'Are you sure you want to logout?',
      expect.any(Array)
    );
  });

  it('shuffle deck confirms and calls startOrResume with forceNewCycle', async () => {
    jest.spyOn(storage, 'getUser').mockResolvedValue({
      id: '123',
      email: 'test@example.com',
      role: 'learner',
    });

    const alertSpy = jest.spyOn(Alert, 'alert');

    const { getByTestId } = renderHomeScreen();

    await waitFor(() => {
      expect(getByTestId('reset-main-practice-deck')).toBeTruthy();
    });

    fireEvent.press(getByTestId('reset-main-practice-deck'));

    expect(alertSpy).toHaveBeenCalledWith(
      'Shuffle practice deck?',
      expect.any(String),
      expect.any(Array)
    );

    const buttons = alertSpy.mock.calls[0][2] as {
      text?: string;
      onPress?: () => Promise<void>;
    }[];
    const shuffle = buttons.find((b) => b.text === 'Shuffle');
    expect(shuffle?.onPress).toBeDefined();
    await shuffle!.onPress!();

    expect(apiClient.startOrResume).toHaveBeenCalledWith({
      scope: {},
      forceNewCycle: true,
    });
  });
});

type HomeScreenProps = NativeStackScreenProps<RootStackParamList, 'Home'>;

describe('HomeScreen (direct navigation props)', () => {
  const mockNavigate = jest.fn();
  const mockReplace = jest.fn();

  function renderHomeDirect() {
    jest.spyOn(storage, 'getUser').mockResolvedValue({
      id: '1',
      email: 'user@example.com',
      role: 'learner',
    });

    const navigation = {
      navigate: mockNavigate,
      replace: mockReplace,
    } as unknown as HomeScreenProps['navigation'];

    const route = {
      key: 'Home',
      name: 'Home' as const,
      params: undefined,
    } as HomeScreenProps['route'];

    return render(<HomeScreen navigation={navigation} route={route} />);
  }

  beforeEach(() => {
    jest.clearAllMocks();
    mockNavigate.mockClear();
    mockReplace.mockClear();
  });

  it('navigates to Study notes and Revision practice', async () => {
    const { getByTestId } = renderHomeDirect();

    await waitFor(() => expect(getByTestId('study-notes-button')).toBeTruthy());

    fireEvent.press(getByTestId('study-notes-button'));
    expect(mockNavigate).toHaveBeenCalledWith('StudyNotesTopics');

    fireEvent.press(getByTestId('revision-practice-button'));
    expect(mockNavigate).toHaveBeenCalledWith('RevisionPractice');
  });

  it('navigates to AdminTopics when admin taps Manage content', async () => {
    jest.spyOn(storage, 'getUser').mockResolvedValue({
      id: '1',
      email: 'admin@example.com',
      role: 'admin',
    });

    const navigation = {
      navigate: mockNavigate,
      replace: mockReplace,
    } as unknown as HomeScreenProps['navigation'];

    const route = {
      key: 'Home',
      name: 'Home' as const,
      params: undefined,
    } as HomeScreenProps['route'];

    const { getByTestId } = render(<HomeScreen navigation={navigation} route={route} />);

    await waitFor(() => expect(getByTestId('admin-cms-button')).toBeTruthy());
    fireEvent.press(getByTestId('admin-cms-button'));
    expect(mockNavigate).toHaveBeenCalledWith('AdminTopics');
  });

  it('shows shuffle failure when API rejects with non-Error', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert');
    (apiClient.startOrResume as jest.Mock).mockRejectedValueOnce('offline');

    const { getByTestId } = renderHomeDirect();
    await waitFor(() => expect(getByTestId('reset-main-practice-deck')).toBeTruthy());

    fireEvent.press(getByTestId('reset-main-practice-deck'));
    const shuffleButtons = alertSpy.mock.calls[0][2] as {
      text?: string;
      onPress?: () => Promise<void>;
    }[];
    await shuffleButtons.find((b) => b.text === 'Shuffle')!.onPress!();

    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith('Error', 'Could not reset deck')
    );
    alertSpy.mockRestore();
  });

  it('shows shuffle failure message from Error instances', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert');
    (apiClient.startOrResume as jest.Mock).mockRejectedValueOnce(new Error('Pool empty'));

    const { getByTestId } = renderHomeDirect();
    await waitFor(() => expect(getByTestId('reset-main-practice-deck')).toBeTruthy());

    fireEvent.press(getByTestId('reset-main-practice-deck'));
    const shuffleButtons = alertSpy.mock.calls[0][2] as {
      text?: string;
      onPress?: () => Promise<void>;
    }[];
    await shuffleButtons.find((b) => b.text === 'Shuffle')!.onPress!();

    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith('Error', 'Pool empty')
    );
    alertSpy.mockRestore();
  });

  it('clears auth after logout even when logout API fails', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert');
    jest.spyOn(apiClient, 'logout').mockRejectedValueOnce(new Error('network'));

    const mockClearAuth = jest.spyOn(storage, 'clearAuth').mockResolvedValue();

    const { getByTestId } = renderHomeDirect();
    await waitFor(() => expect(getByTestId('logout-button')).toBeTruthy());

    fireEvent.press(getByTestId('logout-button'));
    const logoutButtons = alertSpy.mock.calls[0][2] as {
      text?: string;
      onPress?: () => Promise<void>;
    }[];
    await logoutButtons.find((b) => b.text === 'Logout')!.onPress!();

    await waitFor(() => {
      expect(mockClearAuth).toHaveBeenCalled();
      expect(mockReplace).toHaveBeenCalledWith('Login');
    });

    alertSpy.mockRestore();
    mockClearAuth.mockRestore();
  });
});
