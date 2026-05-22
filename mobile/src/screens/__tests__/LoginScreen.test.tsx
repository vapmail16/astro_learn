import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Alert } from 'react-native';
import { LoginScreen } from '../LoginScreen';
import { apiClient } from '../../api/client';
import * as storage from '../../auth/storage';
import type { RootStackParamList } from '../../navigation/types';

// Mock modules
jest.mock('../../api/client');
jest.mock('../../auth/storage');

const Stack = createNativeStackNavigator<RootStackParamList>();

const renderLoginScreen = () => {
  return render(
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="Login" component={LoginScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

describe('LoginScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders login screen correctly', () => {
    const { getByTestId, getByText } = renderLoginScreen();

    expect(getByTestId('login-screen')).toBeTruthy();
    expect(getByText('Astro Learn')).toBeTruthy();
    expect(getByText('Sign in to continue')).toBeTruthy();
    expect(getByTestId('email-input')).toBeTruthy();
    expect(getByTestId('password-input')).toBeTruthy();
    expect(getByTestId('login-button')).toBeTruthy();
  });

  it('handles successful login', async () => {
    const mockLogin = jest.spyOn(apiClient, 'login').mockResolvedValue({
      accessToken: 'test-token',
      expiresIn: 604800,
      user: { id: '123', email: 'test@example.com', role: 'learner' },
    });

    const mockStoreToken = jest.spyOn(storage, 'storeToken').mockResolvedValue();
    const mockStoreUser = jest.spyOn(storage, 'storeUser').mockResolvedValue();

    const { getByTestId } = renderLoginScreen();

    const emailInput = getByTestId('email-input');
    const passwordInput = getByTestId('password-input');
    const loginButton = getByTestId('login-button');

    fireEvent.changeText(emailInput, 'test@example.com');
    fireEvent.changeText(passwordInput, 'password123');
    fireEvent.press(loginButton);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
      });
      expect(mockStoreToken).toHaveBeenCalledWith('test-token');
      expect(mockStoreUser).toHaveBeenCalledWith({
        id: '123',
        email: 'test@example.com',
        role: 'learner',
      });
    });
  });

  it('shows error when login fails', async () => {
    const mockLogin = jest
      .spyOn(apiClient, 'login')
      .mockRejectedValue(new Error('Invalid credentials'));

    const { getByTestId } = renderLoginScreen();

    const emailInput = getByTestId('email-input');
    const passwordInput = getByTestId('password-input');
    const loginButton = getByTestId('login-button');

    fireEvent.changeText(emailInput, 'test@example.com');
    fireEvent.changeText(passwordInput, 'wrongpassword');
    fireEvent.press(loginButton);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalled();
    });
  });

  it('requires email and password before submitting', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert');

    const { getByTestId } = renderLoginScreen();

    fireEvent.press(getByTestId('login-button'));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Error', 'Please enter email and password');
    });

    alertSpy.mockRestore();
  });

  it('disables login button while login request is pending', async () => {
    jest.spyOn(apiClient, 'login').mockImplementation(() => new Promise(() => {}));

    const { getByTestId } = renderLoginScreen();

    const emailInput = getByTestId('email-input');
    const passwordInput = getByTestId('password-input');
    const loginButton = getByTestId('login-button');

    fireEvent.changeText(emailInput, 'test@example.com');
    fireEvent.changeText(passwordInput, 'password123');
    fireEvent.press(loginButton);

    await waitFor(() => {
      expect(loginButton.props.accessibilityState.disabled).toBe(true);
    });
  });
});
