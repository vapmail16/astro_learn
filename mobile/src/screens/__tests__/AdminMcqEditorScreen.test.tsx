import React from 'react';
import { Alert } from 'react-native';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AdminMcqEditorScreen } from '../AdminMcqEditorScreen';
import { apiClient } from '../../api/client';
import type { RootStackParamList } from '../../navigation/types';

jest.mock('../../api/client', () => ({
  apiClient: {
    listMcqsForNote: jest.fn(),
    createMcq: jest.fn(),
    updateMcq: jest.fn(),
  },
}));

jest.spyOn(Alert, 'alert');

const Stack = createNativeStackNavigator<RootStackParamList>();

describe('AdminMcqEditorScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates MCQ with four options', async () => {
    (apiClient.createMcq as jest.Mock).mockResolvedValue({
      mcq: {
        id: 'new',
        noteId: 'n1',
        stem: 'S?',
        options: ['a', 'b', 'c', 'd'],
        correctIndex: 2,
        status: 'published',
        createdAt: '',
        updatedAt: '',
      },
    });

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminMcqEditor"
            component={AdminMcqEditorScreen}
            initialParams={{ noteId: 'n1', noteTitle: 'N' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-mcq-editor'));

    fireEvent.changeText(getByTestId('admin-mcq-stem'), 'What is 2+2?');
    fireEvent.changeText(getByTestId('admin-mcq-opt-0'), '3');
    fireEvent.changeText(getByTestId('admin-mcq-opt-1'), '4');
    fireEvent.changeText(getByTestId('admin-mcq-opt-2'), '5');
    fireEvent.changeText(getByTestId('admin-mcq-opt-3'), '6');
    fireEvent.press(getByTestId('admin-mcq-correct-1'));
    fireEvent.press(getByTestId('admin-mcq-save'));

    await waitFor(() => {
      expect(apiClient.createMcq).toHaveBeenCalledWith(
        'n1',
        expect.objectContaining({
          stem: 'What is 2+2?',
          correctIndex: 1,
          options: ['3', '4', '5', '6'],
        })
      );
    });
  });

  it('alerts when createMcq fails', async () => {
    (apiClient.createMcq as jest.Mock).mockRejectedValue(new Error('denied'));

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminMcqEditor"
            component={AdminMcqEditorScreen}
            initialParams={{ noteId: 'n1', noteTitle: 'N' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-mcq-editor'));

    fireEvent.changeText(getByTestId('admin-mcq-stem'), 'What is 2+2?');
    fireEvent.changeText(getByTestId('admin-mcq-opt-0'), '3');
    fireEvent.changeText(getByTestId('admin-mcq-opt-1'), '4');
    fireEvent.changeText(getByTestId('admin-mcq-opt-2'), '5');
    fireEvent.changeText(getByTestId('admin-mcq-opt-3'), '6');
    fireEvent.press(getByTestId('admin-mcq-save'));

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Save failed', expect.any(String));
    });
  });

  it('loads MCQ when mcqId provided', async () => {
    (apiClient.listMcqsForNote as jest.Mock).mockResolvedValue({
      mcqs: [
        {
          id: 'm1',
          noteId: 'n1',
          stem: 'Loaded?',
          options: ['a1', 'b1', 'c1', 'd1'],
          correctIndex: 3,
          explanation: 'exp',
          status: 'draft',
          createdAt: '',
          updatedAt: '',
        },
      ],
    });

    const { getByDisplayValue } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminMcqEditor"
            component={AdminMcqEditorScreen}
            initialParams={{ noteId: 'n1', noteTitle: 'N', mcqId: 'm1' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => {
      expect(getByDisplayValue('Loaded?')).toBeTruthy();
    });
  });

  it('alerts when updateMcq fails', async () => {
    (apiClient.listMcqsForNote as jest.Mock).mockResolvedValue({
      mcqs: [
        {
          id: 'm1',
          noteId: 'n1',
          stem: 'Loaded?',
          options: ['a1', 'b1', 'c1', 'd1'],
          correctIndex: 3,
          explanation: 'exp',
          status: 'draft',
          createdAt: '',
          updatedAt: '',
        },
      ],
    });
    (apiClient.updateMcq as jest.Mock).mockRejectedValue(new Error('denied'));

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminMcqEditor"
            component={AdminMcqEditorScreen}
            initialParams={{ noteId: 'n1', noteTitle: 'N', mcqId: 'm1' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-mcq-editor'));

    fireEvent.press(getByTestId('admin-mcq-save'));

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Save failed', expect.any(String));
    });
  });

  it('updates MCQ when mcqId is set', async () => {
    (apiClient.listMcqsForNote as jest.Mock).mockResolvedValue({
      mcqs: [
        {
          id: 'm1',
          noteId: 'n1',
          stem: 'Loaded?',
          options: ['a1', 'b1', 'c1', 'd1'],
          correctIndex: 3,
          explanation: 'exp',
          status: 'draft',
          createdAt: '',
          updatedAt: '',
        },
      ],
    });
    (apiClient.updateMcq as jest.Mock).mockResolvedValue({
      mcq: {
        id: 'm1',
        noteId: 'n1',
        stem: 'Updated',
        options: ['a1', 'b1', 'c1', 'd1'],
        correctIndex: 3,
        status: 'published',
        createdAt: '',
        updatedAt: '',
      },
    });

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminMcqEditor"
            component={AdminMcqEditorScreen}
            initialParams={{ noteId: 'n1', noteTitle: 'N', mcqId: 'm1' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-mcq-editor'));

    fireEvent.changeText(getByTestId('admin-mcq-stem'), 'Updated stem');
    fireEvent.press(getByTestId('admin-mcq-status-published'));
    fireEvent.press(getByTestId('admin-mcq-save'));

    await waitFor(() => {
      expect(apiClient.updateMcq).toHaveBeenCalledWith(
        'm1',
        expect.objectContaining({ stem: 'Updated stem', status: 'published' })
      );
    });
  });

  it('alerts when MCQ id is not found in list', async () => {
    (apiClient.listMcqsForNote as jest.Mock).mockResolvedValue({ mcqs: [] });

    render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminMcqEditor"
            component={AdminMcqEditorScreen}
            initialParams={{ noteId: 'n1', noteTitle: 'N', mcqId: 'missing' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Not found', 'This MCQ could not be loaded.');
    });
  });

  it('alerts when stem is empty on save', async () => {
    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminMcqEditor"
            component={AdminMcqEditorScreen}
            initialParams={{ noteId: 'n1', noteTitle: 'N' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-mcq-editor'));

    fireEvent.press(getByTestId('admin-mcq-save'));

    expect(Alert.alert).toHaveBeenCalledWith('Stem', 'Enter the question text.');
  });

  it('alerts when an option is empty on save', async () => {
    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminMcqEditor"
            component={AdminMcqEditorScreen}
            initialParams={{ noteId: 'n1', noteTitle: 'N' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-mcq-editor'));

    fireEvent.changeText(getByTestId('admin-mcq-stem'), 'Q?');
    fireEvent.changeText(getByTestId('admin-mcq-opt-0'), 'a');
    fireEvent.press(getByTestId('admin-mcq-save'));

    expect(Alert.alert).toHaveBeenCalledWith('Options', 'Fill in all four options.');
  });

  it('alerts when load fails for edit mode', async () => {
    (apiClient.listMcqsForNote as jest.Mock).mockRejectedValue(new Error('offline'));

    render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminMcqEditor"
            component={AdminMcqEditorScreen}
            initialParams={{ noteId: 'n1', noteTitle: 'N', mcqId: 'm1' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Load failed', expect.any(String));
    });
  });
});
