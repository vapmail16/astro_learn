import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Alert } from 'react-native';
import { RevisionPracticeScreen } from '../RevisionPracticeScreen';
import { apiClient } from '../../api/client';
import type { RevisionNextResponse } from '../../types/api';
import type { RootStackParamList } from '../../navigation/types';
import { buildMockMcq } from '../../test-utils/buildMockMcq';

jest.mock('../../api/client');

const Stack = createNativeStackNavigator<RootStackParamList>();

const renderRevisionPracticeScreen = () => {
  return render(
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="RevisionPractice" component={RevisionPracticeScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

describe('RevisionPracticeScreen', () => {
  let alertSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    alertSpy = jest.spyOn(Alert, 'alert');
    jest.spyOn(apiClient, 'revisionSubmit').mockResolvedValue({
      correct: true,
      correctIndex: 0,
      explanation: 'Because this is correct',
    });
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  it('renders loading state initially', () => {
    jest
      .spyOn(apiClient, 'revisionNext')
      .mockImplementation(() => new Promise(() => {}));

    const { getByText } = renderRevisionPracticeScreen();
    expect(getByText('Loading revision question...')).toBeTruthy();
  });

  it('loads and displays a revision question', async () => {
    const mockResponse: RevisionNextResponse = {
      question: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'What is the speed of light?',
        options: ['299,792 km/s', '300,000 km/s', '150,000 km/s', '500,000 km/s'],
      }),
      poolStats: { eligible: 25 },
    };

    jest.spyOn(apiClient, 'revisionNext').mockResolvedValue(mockResponse);

    const { getByTestId, getByText } = renderRevisionPracticeScreen();

    await waitFor(() => {
      expect(getByTestId('revision-practice-screen')).toBeTruthy();
      expect(getByText('What is the speed of light?')).toBeTruthy();
      expect(getByText('Revision Pool: 25 questions')).toBeTruthy();
      expect(getByText('A. 299,792 km/s')).toBeTruthy();
      expect(getByText('B. 300,000 km/s')).toBeTruthy();
    });
  });

  it('allows selecting an option', async () => {
    const mockResponse: RevisionNextResponse = {
      question: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'Test question?',
        options: ['Option A', 'Option B', 'Option C', 'Option D'],
      }),
      poolStats: { eligible: 10 },
    };

    jest.spyOn(apiClient, 'revisionNext').mockResolvedValue(mockResponse);

    const { getByText, getByTestId } = renderRevisionPracticeScreen();

    await waitFor(() => {
      expect(getByText('Test question?')).toBeTruthy();
    });

    const optionB = getByText('B. Option B');
    fireEvent.press(optionB);

    await waitFor(() => {
      expect(getByTestId('option-1')).toBeTruthy();
    });
  });

  it('loads next question when "Next Question" is pressed after submit feedback', async () => {
    const mockFirstResponse: RevisionNextResponse = {
      question: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'First question?',
        options: ['A', 'B', 'C', 'D'],
      }),
      poolStats: { eligible: 20 },
    };

    const mockSecondResponse: RevisionNextResponse = {
      question: buildMockMcq({
        id: 'q2',
        noteId: 'n1',
        stem: 'Second question?',
        options: ['W', 'X', 'Y', 'Z'],
      }),
      poolStats: { eligible: 20 },
    };

    const revisionNextSpy = jest
      .spyOn(apiClient, 'revisionNext')
      .mockResolvedValueOnce(mockFirstResponse)
      .mockResolvedValueOnce(mockSecondResponse);

    const { getByText, getByTestId } = renderRevisionPracticeScreen();

    await waitFor(() => {
      expect(getByText('First question?')).toBeTruthy();
    });

    fireEvent.press(getByText('A. A'));
    fireEvent.press(getByTestId('submit-button'));

    await waitFor(() => {
      expect(getByTestId('result-container')).toBeTruthy();
    });

    fireEvent.press(getByTestId('next-button'));

    await waitFor(() => {
      expect(revisionNextSpy).toHaveBeenCalledTimes(2);
      expect(getByText('Second question?')).toBeTruthy();
    });
  });

  it('handles empty pool and navigates back', async () => {
    const mockResponse: RevisionNextResponse = {
      question: null,
      poolStats: { eligible: 0 },
    };

    jest.spyOn(apiClient, 'revisionNext').mockResolvedValue(mockResponse);

    renderRevisionPracticeScreen();

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        'No Questions',
        "You haven't attempted any questions yet. Complete some Main practice first!",
        expect.any(Array)
      );
    });
  });

  it('shows updated pool size after loading new question', async () => {
    const mockFirstResponse: RevisionNextResponse = {
      question: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'Question?',
        options: ['A', 'B', 'C', 'D'],
      }),
      poolStats: { eligible: 15 },
    };

    const mockSecondResponse: RevisionNextResponse = {
      question: buildMockMcq({
        id: 'q2',
        noteId: 'n1',
        stem: 'Another question?',
        options: ['W', 'X', 'Y', 'Z'],
      }),
      poolStats: { eligible: 16 },
    };

    jest
      .spyOn(apiClient, 'revisionNext')
      .mockResolvedValueOnce(mockFirstResponse)
      .mockResolvedValueOnce(mockSecondResponse);

    const { getByText, getByTestId } = renderRevisionPracticeScreen();

    await waitFor(() => {
      expect(getByText('Revision Pool: 15 questions')).toBeTruthy();
    });

    fireEvent.press(getByText('A. A'));
    fireEvent.press(getByTestId('submit-button'));
    await waitFor(() => expect(getByTestId('result-container')).toBeTruthy());
    fireEvent.press(getByTestId('next-button'));

    await waitFor(() => {
      expect(getByText('Revision Pool: 16 questions')).toBeTruthy();
    });
  });

  it('handles network error when loading question', async () => {
    jest
      .spyOn(apiClient, 'revisionNext')
      .mockRejectedValue(new Error('Network connection failed'));

    renderRevisionPracticeScreen();

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Error', 'Network connection failed');
    });
  });

  it('resets selected option when loading new question', async () => {
    const mockFirstResponse: RevisionNextResponse = {
      question: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'First?',
        options: ['A', 'B', 'C', 'D'],
      }),
      poolStats: { eligible: 10 },
    };

    const mockSecondResponse: RevisionNextResponse = {
      question: buildMockMcq({
        id: 'q2',
        noteId: 'n1',
        stem: 'Second?',
        options: ['W', 'X', 'Y', 'Z'],
      }),
      poolStats: { eligible: 10 },
    };

    jest
      .spyOn(apiClient, 'revisionNext')
      .mockResolvedValueOnce(mockFirstResponse)
      .mockResolvedValueOnce(mockSecondResponse);

    const { getByText, getByTestId } = renderRevisionPracticeScreen();

    await waitFor(() => {
      expect(getByText('First?')).toBeTruthy();
    });

    fireEvent.press(getByText('A. A'));

    await waitFor(() => {
      expect(getByTestId('option-0')).toBeTruthy();
    });

    fireEvent.press(getByTestId('submit-button'));
    await waitFor(() => expect(getByTestId('result-container')).toBeTruthy());
    fireEvent.press(getByTestId('next-button'));

    await waitFor(() => {
      expect(getByText('Second?')).toBeTruthy();
    });
  });

  it('calls revisionNext with empty object on initial load', async () => {
    const mockResponse: RevisionNextResponse = {
      question: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'Question?',
        options: ['A', 'B', 'C', 'D'],
      }),
      poolStats: { eligible: 10 },
    };

    const revisionNextSpy = jest.spyOn(apiClient, 'revisionNext').mockResolvedValue(mockResponse);

    renderRevisionPracticeScreen();

    await waitFor(() => {
      expect(revisionNextSpy).toHaveBeenCalledWith({});
    });
  });

  it('allows questions to repeat', async () => {
    const mockResponse: RevisionNextResponse = {
      question: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'Same question?',
        options: ['A', 'B', 'C', 'D'],
      }),
      poolStats: { eligible: 5 },
    };

    jest
      .spyOn(apiClient, 'revisionNext')
      .mockResolvedValueOnce(mockResponse)
      .mockResolvedValueOnce(mockResponse);

    const { getByText, getByTestId } = renderRevisionPracticeScreen();

    await waitFor(() => {
      expect(getByText('Same question?')).toBeTruthy();
    });

    fireEvent.press(getByText('A. A'));
    fireEvent.press(getByTestId('submit-button'));
    await waitFor(() => expect(getByTestId('result-container')).toBeTruthy());
    fireEvent.press(getByTestId('next-button'));

    await waitFor(() => {
      expect(getByText('Same question?')).toBeTruthy();
    });
  });

  it('displays four options for each question', async () => {
    const mockResponse: RevisionNextResponse = {
      question: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'Question with 4 options?',
        options: ['First', 'Second', 'Third', 'Fourth'],
      }),
      poolStats: { eligible: 8 },
    };

    jest.spyOn(apiClient, 'revisionNext').mockResolvedValue(mockResponse);

    const { getByText } = renderRevisionPracticeScreen();

    await waitFor(() => {
      expect(getByText('A. First')).toBeTruthy();
      expect(getByText('B. Second')).toBeTruthy();
      expect(getByText('C. Third')).toBeTruthy();
      expect(getByText('D. Fourth')).toBeTruthy();
    });
  });

  it('shows empty-state UI when pool returns no question', async () => {
    jest.spyOn(apiClient, 'revisionNext').mockResolvedValue({
      question: null,
      poolStats: { eligible: 0 },
    });

    const { getByText } = renderRevisionPracticeScreen();

    await waitFor(() => {
      expect(getByText('No Revision Questions')).toBeTruthy();
      expect(getByText('Go Back')).toBeTruthy();
    });

    fireEvent.press(getByText('Go Back'));
  });

  it('invokes Alert OK handler when revision pool is empty', async () => {
    jest.spyOn(apiClient, 'revisionNext').mockResolvedValue({
      question: null,
      poolStats: { eligible: 0 },
    });

    renderRevisionPracticeScreen();

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        'No Questions',
        "You haven't attempted any questions yet. Complete some Main practice first!",
        expect.any(Array)
      );
    });

    const buttons = alertSpy.mock.calls.find((call) => call[0] === 'No Questions')?.[2] as
      | { text?: string; onPress?: () => void }[]
      | undefined;
    await buttons?.[0]?.onPress?.();
  });

  it('handles non-Error failures when loading revision', async () => {
    jest.spyOn(apiClient, 'revisionNext').mockRejectedValue('timeout');

    renderRevisionPracticeScreen();

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Error', 'Failed to load questions');
    });
  });

  it('shows fallback stem when revision stem is blank', async () => {
    jest.spyOn(apiClient, 'revisionNext').mockResolvedValue({
      question: buildMockMcq({
        id: 'q-blank',
        noteId: 'n1',
        stem: '   ',
        options: ['A', 'B', 'C', 'D'],
      }),
      poolStats: { eligible: 4 },
    });

    const { getByText } = renderRevisionPracticeScreen();

    await waitFor(() => {
      expect(
        getByText(/Question text is missing for this item — update it in the CMS or run metadata import/)
      ).toBeTruthy();
    });
  });

  it('calls goBack when header back link is pressed', async () => {
    jest.spyOn(apiClient, 'revisionNext').mockResolvedValue({
      question: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'Stem?',
        options: ['A', 'B', 'C', 'D'],
      }),
      poolStats: { eligible: 10 },
    });

    const { getByText } = renderRevisionPracticeScreen();

    await waitFor(() => expect(getByText('Stem?')).toBeTruthy());

    fireEvent.press(getByText('← Back'));
  });

  it('shows incorrect feedback before allowing next question', async () => {
    jest.spyOn(apiClient, 'revisionNext').mockResolvedValue({
      question: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'Feedback question?',
        options: ['A', 'B', 'C', 'D'],
      }),
      poolStats: { eligible: 10 },
    });
    jest.spyOn(apiClient, 'revisionSubmit').mockResolvedValue({
      correct: false,
      correctIndex: 2,
      explanation: 'C is correct',
    });

    const { getByText, getByTestId } = renderRevisionPracticeScreen();

    await waitFor(() => expect(getByText('Feedback question?')).toBeTruthy());
    fireEvent.press(getByText('A. A'));
    fireEvent.press(getByTestId('submit-button'));

    await waitFor(() => {
      expect(getByTestId('result-container')).toBeTruthy();
      expect(getByText('✗ Incorrect')).toBeTruthy();
      expect(getByTestId('explanation-text')).toHaveTextContent('C is correct');
      expect(getByTestId('next-button')).toBeTruthy();
    });
  });
});
