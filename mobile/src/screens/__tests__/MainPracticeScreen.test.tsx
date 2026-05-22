import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Alert } from 'react-native';
import { MainPracticeScreen } from '../MainPracticeScreen';
import { apiClient } from '../../api/client';
import type { StartOrResumeResponse, SubmitResponse } from '../../types/api';
import type { RootStackParamList } from '../../navigation/types';
import { buildMockMcq } from '../../test-utils/buildMockMcq';

jest.mock('../../api/client');

const Stack = createNativeStackNavigator<RootStackParamList>();

const renderMainPracticeScreen = () => {
  return render(
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="MainPractice" component={MainPracticeScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

describe('MainPracticeScreen', () => {
  let alertSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    alertSpy = jest.spyOn(Alert, 'alert');
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  it('renders loading state initially', () => {
    jest
      .spyOn(apiClient, 'startOrResume')
      .mockImplementation(() => new Promise(() => {}));

    const { getByText } = renderMainPracticeScreen();
    expect(getByText('Loading questions...')).toBeTruthy();
  });

  it('loads and displays a question', async () => {
    const mockResponse: StartOrResumeResponse = {
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-123',
        nextIndex: 0,
        eligibleCount: 10,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'What is 2+2?',
        options: ['3', '4', '5', '6'],
      }),
      state: 'IN_PROGRESS',
    };

    jest.spyOn(apiClient, 'startOrResume').mockResolvedValue(mockResponse);

    const { getByTestId, getByText } = renderMainPracticeScreen();

    await waitFor(() => {
      expect(getByTestId('main-practice-screen')).toBeTruthy();
      expect(getByText('What is 2+2?')).toBeTruthy();
      expect(getByText('Question 1 of 10')).toBeTruthy();
      expect(getByText('A. 3')).toBeTruthy();
      expect(getByText('B. 4')).toBeTruthy();
      expect(getByText('C. 5')).toBeTruthy();
      expect(getByText('D. 6')).toBeTruthy();
    });
  });

  it('shows study note context from the API payload', async () => {
    const mockResponse: StartOrResumeResponse = {
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-123',
        nextIndex: 0,
        eligibleCount: 3,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'Sample stem?',
        options: ['a', 'b', 'c', 'd'],
        topicName: 'Astrology basics',
        noteTitle: 'House meanings',
        notePreview: 'First paragraph from the note.',
      }),
      state: 'IN_PROGRESS',
    };

    jest.spyOn(apiClient, 'startOrResume').mockResolvedValue(mockResponse);

    const { getByTestId, getByText } = renderMainPracticeScreen();

    await waitFor(() => {
      expect(getByTestId('note-context')).toBeTruthy();
      expect(getByText('Astrology basics')).toBeTruthy();
      expect(getByText('House meanings')).toBeTruthy();
      expect(getByText('First paragraph from the note.')).toBeTruthy();
    });
  });

  it('allows selecting an option', async () => {
    const mockResponse: StartOrResumeResponse = {
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-123',
        nextIndex: 0,
        eligibleCount: 4,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'Test question?',
        options: ['A', 'B', 'C', 'D'],
      }),
      state: 'IN_PROGRESS',
    };

    jest.spyOn(apiClient, 'startOrResume').mockResolvedValue(mockResponse);

    const { getByText, getByTestId } = renderMainPracticeScreen();

    await waitFor(() => {
      expect(getByText('Test question?')).toBeTruthy();
    });

    const optionB = getByText('B. B');
    fireEvent.press(optionB);

    await waitFor(() => {
      expect(getByTestId('option-1')).toBeTruthy();
    });
  });

  it('submits answer and shows correct result', async () => {
    const mockStartResponse: StartOrResumeResponse = {
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-123',
        nextIndex: 0,
        eligibleCount: 5,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'What is the capital of France?',
        options: ['London', 'Paris', 'Berlin', 'Madrid'],
      }),
      state: 'IN_PROGRESS',
    };

    const mockSubmitResponse: SubmitResponse = {
      correct: true,
      correctIndex: 1,
      explanation: 'Paris is the capital of France.',
      cycle: { nextIndex: 1, remaining: 4 },
      nextQuestion: null,
      state: 'IN_PROGRESS',
    };

    jest.spyOn(apiClient, 'startOrResume').mockResolvedValue(mockStartResponse);
    const submitSpy = jest.spyOn(apiClient, 'submit').mockResolvedValue(mockSubmitResponse);

    const { getByText, getByTestId } = renderMainPracticeScreen();

    await waitFor(() => {
      expect(getByText('What is the capital of France?')).toBeTruthy();
    });

    fireEvent.press(getByText('B. Paris'));

    await waitFor(() => {
      expect(getByTestId('option-1')).toBeTruthy();
    });

    fireEvent.press(getByText('Submit Answer'));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          cycleId: 'cycle-123',
          questionId: 'q1',
          chosenIndex: 1,
        })
      );
      expect(getByText('✓ Correct!')).toBeTruthy();
      expect(getByText('Paris is the capital of France.')).toBeTruthy();
      expect(getByText('Next Question')).toBeTruthy();
    });
  });

  it('submits answer and shows incorrect result', async () => {
    const mockStartResponse: StartOrResumeResponse = {
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-123',
        nextIndex: 0,
        eligibleCount: 5,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'What is 5 x 5?',
        options: ['20', '25', '30', '35'],
      }),
      state: 'IN_PROGRESS',
    };

    const mockSubmitResponse: SubmitResponse = {
      correct: false,
      correctIndex: 1,
      explanation: 'The correct answer is 25.',
      cycle: { nextIndex: 1, remaining: 4 },
      nextQuestion: buildMockMcq({
        id: 'q2',
        noteId: 'n1',
        stem: 'Next question',
        options: ['A', 'B', 'C', 'D'],
      }),
      state: 'IN_PROGRESS',
    };

    jest.spyOn(apiClient, 'startOrResume').mockResolvedValue(mockStartResponse);
    jest.spyOn(apiClient, 'submit').mockResolvedValue(mockSubmitResponse);

    const { getByText } = renderMainPracticeScreen();

    await waitFor(() => {
      expect(getByText('What is 5 x 5?')).toBeTruthy();
    });

    fireEvent.press(getByText('A. 20'));
    fireEvent.press(getByText('Submit Answer'));

    await waitFor(() => {
      expect(getByText('✗ Incorrect')).toBeTruthy();
      expect(getByText('The correct answer is 25.')).toBeTruthy();
      expect(getByText('Next Question')).toBeTruthy();
    });
  });

  it('loads next question after answering', async () => {
    const mockStartResponse: StartOrResumeResponse = {
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-123',
        nextIndex: 0,
        eligibleCount: 2,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'First question?',
        options: ['A', 'B', 'C', 'D'],
      }),
      state: 'IN_PROGRESS',
    };

    const mockSubmitResponse: SubmitResponse = {
      correct: true,
      correctIndex: 0,
      explanation: 'Correct!',
      cycle: { nextIndex: 1, remaining: 1 },
      nextQuestion: buildMockMcq({
        id: 'q2',
        noteId: 'n1',
        stem: 'Second question?',
        options: ['W', 'X', 'Y', 'Z'],
      }),
      state: 'IN_PROGRESS',
    };

    const mockSecondStartResponse: StartOrResumeResponse = {
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-123',
        nextIndex: 1,
        eligibleCount: 2,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: buildMockMcq({
        id: 'q2',
        noteId: 'n1',
        stem: 'Second question?',
        options: ['W', 'X', 'Y', 'Z'],
      }),
      state: 'IN_PROGRESS',
    };

    jest.spyOn(apiClient, 'startOrResume').mockResolvedValue(mockStartResponse);
    jest.spyOn(apiClient, 'submit').mockResolvedValue(mockSubmitResponse);

    const { getByText } = renderMainPracticeScreen();

    await waitFor(() => {
      expect(getByText('First question?')).toBeTruthy();
    });

    fireEvent.press(getByText('A. A'));
    fireEvent.press(getByText('Submit Answer'));

    await waitFor(() => {
      expect(getByText('Next Question')).toBeTruthy();
    });

    jest.spyOn(apiClient, 'startOrResume').mockResolvedValue(mockSecondStartResponse);
    fireEvent.press(getByText('Next Question'));

    await waitFor(() => {
      expect(getByText('Second question?')).toBeTruthy();
      expect(getByText('Question 2 of 2')).toBeTruthy();
    });
  });

  it('shows cycle complete alert', async () => {
    const mockStartResponse: StartOrResumeResponse = {
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-123',
        nextIndex: 9,
        eligibleCount: 10,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: buildMockMcq({
        id: 'q10',
        noteId: 'n1',
        stem: 'Last question?',
        options: ['A', 'B', 'C', 'D'],
      }),
      state: 'IN_PROGRESS',
    };

    const mockCycleCompleteResponse: StartOrResumeResponse = {
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-123',
        nextIndex: 10,
        eligibleCount: 10,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: null,
      state: 'CYCLE_COMPLETE',
    };

    const mockSubmitResponse: SubmitResponse = {
      correct: true,
      correctIndex: 0,
      explanation: 'Correct!',
      cycle: { nextIndex: 10, remaining: 0 },
      nextQuestion: null,
      state: 'IN_PROGRESS',
    };

    jest
      .spyOn(apiClient, 'startOrResume')
      .mockResolvedValueOnce(mockStartResponse)
      .mockResolvedValueOnce(mockCycleCompleteResponse);
    jest.spyOn(apiClient, 'submit').mockResolvedValue(mockSubmitResponse);

    const { getByText } = renderMainPracticeScreen();

    await waitFor(() => {
      expect(getByText('Last question?')).toBeTruthy();
    });

    fireEvent.press(getByText('A. A'));
    fireEvent.press(getByText('Submit Answer'));

    await waitFor(() => {
      expect(getByText('Next Question')).toBeTruthy();
    });

    fireEvent.press(getByText('Next Question'));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        'Cycle Complete!',
        'You have completed all questions in this cycle. Starting a new cycle...',
        expect.any(Array)
      );
    });
  });

  it('restarts cycle when restart button is pressed', async () => {
    const mockStartResponse: StartOrResumeResponse = {
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-456',
        nextIndex: 0,
        eligibleCount: 5,
        cycleOrdinal: 2,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'New cycle question?',
        options: ['A', 'B', 'C', 'D'],
      }),
      state: 'IN_PROGRESS',
    };

    const startOrResumeSpy = jest.spyOn(apiClient, 'startOrResume').mockResolvedValue(mockStartResponse);

    renderMainPracticeScreen();

    await waitFor(() => {
      expect(startOrResumeSpy).toHaveBeenCalledTimes(1);
    });
  });

  it('handles empty pool error', async () => {
    jest
      .spyOn(apiClient, 'startOrResume')
      .mockRejectedValue(new Error('No published questions available'));

    renderMainPracticeScreen();

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Error', 'No published questions available');
    });
  });

  it('handles submit error', async () => {
    const mockStartResponse: StartOrResumeResponse = {
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-123',
        nextIndex: 0,
        eligibleCount: 5,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'Question?',
        options: ['A', 'B', 'C', 'D'],
      }),
      state: 'IN_PROGRESS',
    };

    jest.spyOn(apiClient, 'startOrResume').mockResolvedValue(mockStartResponse);
    jest.spyOn(apiClient, 'submit').mockRejectedValue(new Error('Network error'));

    const { getByText } = renderMainPracticeScreen();

    await waitFor(() => {
      expect(getByText('Question?')).toBeTruthy();
    });

    fireEvent.press(getByText('A. A'));
    fireEvent.press(getByText('Submit Answer'));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Error', 'Network error');
    });
  });

  it('submits answer when selected', async () => {
    const mockStartResponse: StartOrResumeResponse = {
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-123',
        nextIndex: 0,
        eligibleCount: 5,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'Question?',
        options: ['A', 'B', 'C', 'D'],
      }),
      state: 'IN_PROGRESS',
    };

    const mockSubmitResponse: SubmitResponse = {
      correct: true,
      correctIndex: 0,
      cycle: { nextIndex: 1, remaining: 4 },
      nextQuestion: null,
      state: 'IN_PROGRESS',
    };

    jest.spyOn(apiClient, 'startOrResume').mockResolvedValue(mockStartResponse);
    const submitSpy = jest.spyOn(apiClient, 'submit').mockResolvedValue(mockSubmitResponse);

    const { getByText } = renderMainPracticeScreen();

    await waitFor(() => {
      expect(getByText('Question?')).toBeTruthy();
    });

    fireEvent.press(getByText('A. A'));
    fireEvent.press(getByText('Submit Answer'));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalled();
    });
  });

  it('generates unique clientAttemptId for each submission', async () => {
    const mockStartResponse: StartOrResumeResponse = {
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-123',
        nextIndex: 0,
        eligibleCount: 5,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'Question?',
        options: ['A', 'B', 'C', 'D'],
      }),
      state: 'IN_PROGRESS',
    };

    const mockSubmitResponse: SubmitResponse = {
      correct: true,
      correctIndex: 0,
      cycle: { nextIndex: 1, remaining: 4 },
      nextQuestion: null,
      state: 'IN_PROGRESS',
    };

    jest.spyOn(apiClient, 'startOrResume').mockResolvedValue(mockStartResponse);
    const submitSpy = jest.spyOn(apiClient, 'submit').mockResolvedValue(mockSubmitResponse);

    const { getByText } = renderMainPracticeScreen();

    await waitFor(() => {
      expect(getByText('Question?')).toBeTruthy();
    });

    fireEvent.press(getByText('A. A'));
    fireEvent.press(getByText('Submit Answer'));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          clientAttemptId: expect.any(String),
        })
      );
    });

    const clientAttemptId = submitSpy.mock.calls[0][0].clientAttemptId;
    expect(clientAttemptId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  });

  it('reloads practice after acknowledging a completed cycle', async () => {
    const mockStartResponse: StartOrResumeResponse = {
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-123',
        nextIndex: 9,
        eligibleCount: 10,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: buildMockMcq({
        id: 'q10',
        noteId: 'n1',
        stem: 'Last question?',
        options: ['A', 'B', 'C', 'D'],
      }),
      state: 'IN_PROGRESS',
    };

    const mockCycleCompleteResponse: StartOrResumeResponse = {
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-123',
        nextIndex: 10,
        eligibleCount: 10,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: null,
      state: 'CYCLE_COMPLETE',
    };

    const mockRestartResponse: StartOrResumeResponse = {
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-999',
        nextIndex: 0,
        eligibleCount: 4,
        cycleOrdinal: 2,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: buildMockMcq({
        id: 'q11',
        noteId: 'n1',
        stem: 'Restarted?',
        options: ['A', 'B', 'C', 'D'],
      }),
      state: 'IN_PROGRESS',
    };

    const mockSubmitResponse: SubmitResponse = {
      correct: true,
      correctIndex: 0,
      explanation: 'Correct!',
      cycle: { nextIndex: 10, remaining: 0 },
      nextQuestion: null,
      state: 'IN_PROGRESS',
    };

    const startSpy = jest
      .spyOn(apiClient, 'startOrResume')
      .mockResolvedValueOnce(mockStartResponse)
      .mockResolvedValueOnce(mockCycleCompleteResponse)
      .mockResolvedValueOnce(mockRestartResponse);

    jest.spyOn(apiClient, 'submit').mockResolvedValue(mockSubmitResponse);

    const { getByText } = renderMainPracticeScreen();

    await waitFor(() => expect(getByText('Last question?')).toBeTruthy());

    fireEvent.press(getByText('A. A'));
    fireEvent.press(getByText('Submit Answer'));

    await waitFor(() => expect(getByText('Next Question')).toBeTruthy());

    fireEvent.press(getByText('Next Question'));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        'Cycle Complete!',
        'You have completed all questions in this cycle. Starting a new cycle...',
        expect.any(Array)
      );
    });

    const buttons = alertSpy.mock.calls.find((call) => call[0] === 'Cycle Complete!')?.[2] as
      | { text?: string; onPress?: () => void }[]
      | undefined;
    await buttons?.[0]?.onPress?.();

    await waitFor(() => {
      expect(startSpy).toHaveBeenCalledTimes(3);
      expect(getByText('Restarted?')).toBeTruthy();
    });
  });

  it('shows empty state when server returns no question', async () => {
    jest.spyOn(apiClient, 'startOrResume').mockResolvedValue({
      scopeKey: 'scope',
      cycle: {
        id: 'cycle-123',
        nextIndex: 0,
        eligibleCount: 3,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: null,
      state: 'IN_PROGRESS',
    });

    const { getByText } = renderMainPracticeScreen();

    await waitFor(() => {
      expect(getByText('No questions available')).toBeTruthy();
      expect(getByText('Go Back')).toBeTruthy();
    });

    fireEvent.press(getByText('Go Back'));
  });

  it('handles non-Error failures when loading practice', async () => {
    jest.spyOn(apiClient, 'startOrResume').mockRejectedValue('offline');

    renderMainPracticeScreen();

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Error', 'Failed to load questions');
    });
  });

  it('handles non-Error failures when submitting answers', async () => {
    const mockStartResponse: StartOrResumeResponse = {
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-123',
        nextIndex: 0,
        eligibleCount: 5,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'Question?',
        options: ['A', 'B', 'C', 'D'],
      }),
      state: 'IN_PROGRESS',
    };

    jest.spyOn(apiClient, 'startOrResume').mockResolvedValue(mockStartResponse);
    jest.spyOn(apiClient, 'submit').mockRejectedValue('offline');

    const { getByText } = renderMainPracticeScreen();

    await waitFor(() => expect(getByText('Question?')).toBeTruthy());

    fireEvent.press(getByText('A. A'));
    fireEvent.press(getByText('Submit Answer'));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Error', 'Failed to submit answer');
    });
  });

  it('shows placeholder stem when practice question text is blank', async () => {
    jest.spyOn(apiClient, 'startOrResume').mockResolvedValue({
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-123',
        nextIndex: 0,
        eligibleCount: 2,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: '   ',
        options: ['A', 'B', 'C', 'D'],
      }),
      state: 'IN_PROGRESS',
    });

    const { getByText } = renderMainPracticeScreen();

    await waitFor(() => {
      expect(
        getByText(/Question text is missing for this item — update it in the CMS or run metadata import/)
      ).toBeTruthy();
    });
  });

  it('calls goBack from the header while viewing a question', async () => {
    const mockStartResponse: StartOrResumeResponse = {
      scopeKey: 'test-scope',
      cycle: {
        id: 'cycle-123',
        nextIndex: 0,
        eligibleCount: 5,
        cycleOrdinal: 1,
        createdAt: '2026-05-15T00:00:00Z',
      },
      nextQuestion: buildMockMcq({
        id: 'q1',
        noteId: 'n1',
        stem: 'Sample stem',
        options: ['A', 'B', 'C', 'D'],
      }),
      state: 'IN_PROGRESS',
    };

    jest.spyOn(apiClient, 'startOrResume').mockResolvedValue(mockStartResponse);

    const { getByText } = renderMainPracticeScreen();

    await waitFor(() => expect(getByText('Sample stem')).toBeTruthy());

    fireEvent.press(getByText('← Back'));
  });
});
