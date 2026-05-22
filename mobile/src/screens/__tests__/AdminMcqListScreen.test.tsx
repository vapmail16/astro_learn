import React from 'react';
import { Alert, Text } from 'react-native';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AdminMcqListScreen } from '../AdminMcqListScreen';
import { apiClient } from '../../api/client';
import type { RootStackParamList } from '../../navigation/types';

jest.mock('../../api/client', () => ({
  apiClient: {
    listMcqsForNote: jest.fn(),
    deleteMcq: jest.fn(),
  },
}));

const Stack = createNativeStackNavigator<RootStackParamList>();

function AdminMcqEditorLand() {
  return <Text testID="admin-mcq-editor-landed">editor</Text>;
}

describe('AdminMcqListScreen', () => {
  const alertSpy = jest.spyOn(Alert, 'alert');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lists mcqs', async () => {
    (apiClient.listMcqsForNote as jest.Mock).mockResolvedValue({
      mcqs: [
        {
          id: 'm1',
          noteId: 'n1',
          stem: 'Question one?',
          options: ['a', 'b', 'c', 'd'],
          correctIndex: 0,
          status: 'published',
          createdAt: '',
          updatedAt: '',
        },
      ],
    });

    const { getByTestId, getByText } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminMcqList"
            component={AdminMcqListScreen}
            initialParams={{ noteId: 'n1', noteTitle: 'Note' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => {
      expect(getByText('Question one?')).toBeTruthy();
      expect(getByTestId('admin-mcq-row-m1')).toBeTruthy();
    });
  });

  it('navigates to new MCQ editor', async () => {
    (apiClient.listMcqsForNote as jest.Mock).mockResolvedValue({ mcqs: [] });

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminMcqList"
            component={AdminMcqListScreen}
            initialParams={{ noteId: 'n1', noteTitle: 'Note' }}
          />
          <Stack.Screen name="AdminMcqEditor" component={AdminMcqEditorLand} />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-mcq-list'));

    fireEvent.press(getByTestId('admin-mcq-new'));

    await waitFor(() => expect(getByTestId('admin-mcq-editor-landed')).toBeTruthy());
  });

  it('navigates to edit MCQ when a row is pressed', async () => {
    (apiClient.listMcqsForNote as jest.Mock).mockResolvedValue({
      mcqs: [
        {
          id: 'm1',
          noteId: 'n1',
          stem: 'Question one?',
          options: ['a', 'b', 'c', 'd'],
          correctIndex: 0,
          status: 'published',
          createdAt: '',
          updatedAt: '',
        },
      ],
    });

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminMcqList"
            component={AdminMcqListScreen}
            initialParams={{ noteId: 'n1', noteTitle: 'Note' }}
          />
          <Stack.Screen name="AdminMcqEditor" component={AdminMcqEditorLand} />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-mcq-row-m1'));

    fireEvent.press(getByTestId('admin-mcq-row-m1'));

    await waitFor(() => expect(getByTestId('admin-mcq-editor-landed')).toBeTruthy());
  });

  it('alerts when listMcqsForNote fails', async () => {
    (apiClient.listMcqsForNote as jest.Mock).mockRejectedValue(new Error('offline'));

    render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminMcqList"
            component={AdminMcqListScreen}
            initialParams={{ noteId: 'n1', noteTitle: 'Note' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Could not load MCQs', expect.any(String));
    });
  });

  it('alerts when deleteMcq fails', async () => {
    (apiClient.listMcqsForNote as jest.Mock).mockResolvedValue({
      mcqs: [
        {
          id: 'm1',
          noteId: 'n1',
          stem: 'Q',
          options: ['a', 'b', 'c', 'd'],
          correctIndex: 0,
          status: 'draft',
          createdAt: '',
          updatedAt: '',
        },
      ],
    });
    (apiClient.deleteMcq as jest.Mock).mockRejectedValue(new Error('denied'));

    (Alert.alert as jest.Mock).mockImplementation((title, _message, buttons) => {
      if (title === 'Delete MCQ?') {
        const delBtn = buttons?.find((b: { text?: string }) => b.text === 'Delete');
        void delBtn?.onPress?.();
      }
    });

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminMcqList"
            component={AdminMcqListScreen}
            initialParams={{ noteId: 'n1', noteTitle: 'Note' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-mcq-del-m1'));
    fireEvent.press(getByTestId('admin-mcq-del-m1'));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Delete failed', expect.any(String));
    });
  });

  it('confirm delete calls deleteMcq and reloads', async () => {
    (apiClient.listMcqsForNote as jest.Mock)
      .mockResolvedValueOnce({
        mcqs: [
          {
            id: 'm1',
            noteId: 'n1',
            stem: 'Q',
            options: ['a', 'b', 'c', 'd'],
            correctIndex: 0,
            status: 'draft',
            createdAt: '',
            updatedAt: '',
          },
        ],
      })
      .mockResolvedValueOnce({ mcqs: [] });
    (apiClient.deleteMcq as jest.Mock).mockResolvedValue(undefined);

    (Alert.alert as jest.Mock).mockImplementation((_title, _message, buttons) => {
      const delBtn = buttons?.find((b: { text: string }) => b.text === 'Delete');
      delBtn?.onPress?.();
    });

    const { getByTestId } = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="AdminMcqList"
            component={AdminMcqListScreen}
            initialParams={{ noteId: 'n1', noteTitle: 'Note' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );

    await waitFor(() => getByTestId('admin-mcq-del-m1'));
    fireEvent.press(getByTestId('admin-mcq-del-m1'));

    await waitFor(() => {
      expect(apiClient.deleteMcq).toHaveBeenCalledWith('m1');
      expect(apiClient.listMcqsForNote).toHaveBeenCalledTimes(2);
    });
  });
});
