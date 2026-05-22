import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import App from '../App';
import * as storage from '../src/auth/storage';
import { apiClient } from '../src/api/client';

jest.mock('../src/auth/storage');
jest.mock('../src/api/client', () => ({
  apiClient: {
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn().mockResolvedValue(undefined),
    startOrResume: jest.fn(),
    submit: jest.fn(),
    revisionNext: jest.fn(),
    listTopics: jest.fn().mockResolvedValue({
      topics: [{ id: 't1', name: 'Topic X' }],
    }),
    listNotesForTopic: jest.fn().mockResolvedValue({
      notes: [{ id: 'n1', title: 'Note one', sortOrder: 0 }],
    }),
    getStudyNote: jest.fn(),
    getMe: jest.fn(),
  },
}));

describe('App', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render loading state initially', () => {
    jest.spyOn(storage, 'isAuthenticated').mockImplementation(() => new Promise(() => {}));

    const { getByTestId } = render(<App />);
    expect(() => getByTestId('login-screen')).toThrow();
  });

  it('should render Login screen when not authenticated', async () => {
    jest.spyOn(storage, 'isAuthenticated').mockResolvedValue(false);

    const { findByTestId } = render(<App />);
    const loginScreen = await findByTestId('login-screen');
    expect(loginScreen).toBeTruthy();
  });

  it('should render Home screen when authenticated', async () => {
    jest.spyOn(storage, 'isAuthenticated').mockResolvedValue(true);
    jest.spyOn(storage, 'getUser').mockResolvedValue({
      id: '123',
      email: 'test@example.com',
      role: 'learner',
    });

    const { findByTestId } = render(<App />);
    const homeScreen = await findByTestId('home-screen');
    expect(homeScreen).toBeTruthy();
  });

  it('navigates Home → Study notes → Topic list using stack screen options', async () => {
    jest.spyOn(storage, 'isAuthenticated').mockResolvedValue(true);
    jest.spyOn(storage, 'getUser').mockResolvedValue({
      id: '123',
      email: 'test@example.com',
      role: 'learner',
    });

    const { findByTestId, getByTestId } = render(<App />);

    await findByTestId('home-screen');

    fireEvent.press(getByTestId('study-notes-button'));

    await waitFor(() => expect(getByTestId('study-notes-topics')).toBeTruthy());

    fireEvent.press(getByTestId('study-notes-topic-t1'));

    await waitFor(() => {
      expect(apiClient.listNotesForTopic).toHaveBeenCalledWith('t1');
      expect(getByTestId('study-notes-list')).toBeTruthy();
    });
  });
});
