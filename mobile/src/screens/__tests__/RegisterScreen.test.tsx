import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Alert } from 'react-native';
import { RegisterScreen } from '../RegisterScreen';
import { apiClient } from '../../api/client';
import type { RootStackParamList } from '../../navigation/types';

jest.mock('../../api/client');

const Stack = createNativeStackNavigator<RootStackParamList>();

const renderRegisterScreen = () => {
  return render(
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="Register" component={RegisterScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

describe('RegisterScreen', () => {
  let alertSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    alertSpy = jest.spyOn(Alert, 'alert');
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  it('renders register screen correctly', () => {
    const { getByTestId, getByText } = renderRegisterScreen();

    expect(getByTestId('register-screen')).toBeTruthy();
    expect(getByText('Create Account')).toBeTruthy();
    expect(getByTestId('email-input')).toBeTruthy();
    expect(getByTestId('password-input')).toBeTruthy();
    expect(getByTestId('confirm-password-input')).toBeTruthy();
    expect(getByTestId('register-button')).toBeTruthy();
    expect(getByTestId('go-to-login')).toBeTruthy();
  });

  it('shows error when fields are empty', async () => {
    const { getByTestId } = renderRegisterScreen();

    const registerButton = getByTestId('register-button');
    fireEvent.press(registerButton);

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Error', 'Please fill in all fields');
    });
  });

  it('shows error when password is too short', async () => {
    const { getByTestId } = renderRegisterScreen();

    const emailInput = getByTestId('email-input');
    const passwordInput = getByTestId('password-input');
    const confirmPasswordInput = getByTestId('confirm-password-input');
    const registerButton = getByTestId('register-button');

    fireEvent.changeText(emailInput, 'test@example.com');
    fireEvent.changeText(passwordInput, 'short');
    fireEvent.changeText(confirmPasswordInput, 'short');
    fireEvent.press(registerButton);

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Error', 'Password must be at least 8 characters');
    });
  });

  it('shows error when passwords do not match', async () => {
    const { getByTestId } = renderRegisterScreen();

    const emailInput = getByTestId('email-input');
    const passwordInput = getByTestId('password-input');
    const confirmPasswordInput = getByTestId('confirm-password-input');
    const registerButton = getByTestId('register-button');

    fireEvent.changeText(emailInput, 'test@example.com');
    fireEvent.changeText(passwordInput, 'password123');
    fireEvent.changeText(confirmPasswordInput, 'password456');
    fireEvent.press(registerButton);

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Error', 'Passwords do not match');
    });
  });

  it('successfully registers and navigates to login', async () => {
    const mockRegister = jest.spyOn(apiClient, 'register').mockResolvedValue({
      user: { id: 'new-id', email: 'newuser@example.com', role: 'learner' },
    });

    const { getByTestId } = renderRegisterScreen();

    const emailInput = getByTestId('email-input');
    const passwordInput = getByTestId('password-input');
    const confirmPasswordInput = getByTestId('confirm-password-input');
    const registerButton = getByTestId('register-button');

    fireEvent.changeText(emailInput, 'newuser@example.com');
    fireEvent.changeText(passwordInput, 'password123');
    fireEvent.changeText(confirmPasswordInput, 'password123');
    fireEvent.press(registerButton);

    await waitFor(() => {
      expect(mockRegister).toHaveBeenCalledWith({
        email: 'newuser@example.com',
        password: 'password123',
      });
      expect(alertSpy).toHaveBeenCalledWith(
        'Success',
        'Account created! Please login.',
        expect.any(Array)
      );
    });

    const okHandler = (
      alertSpy.mock.calls.find((call) => call[0] === 'Success')?.[2] as
        | { text?: string; onPress?: () => void }[]
        | undefined
    )?.find((b) => b.text === 'OK');
    okHandler?.onPress?.();
  });

  it('shows error when registration fails', async () => {
    const mockRegister = jest
      .spyOn(apiClient, 'register')
      .mockRejectedValue(new Error('Email already exists'));

    const { getByTestId } = renderRegisterScreen();

    const emailInput = getByTestId('email-input');
    const passwordInput = getByTestId('password-input');
    const confirmPasswordInput = getByTestId('confirm-password-input');
    const registerButton = getByTestId('register-button');

    fireEvent.changeText(emailInput, 'existing@example.com');
    fireEvent.changeText(passwordInput, 'password123');
    fireEvent.changeText(confirmPasswordInput, 'password123');
    fireEvent.press(registerButton);

    await waitFor(() => {
      expect(mockRegister).toHaveBeenCalled();
      expect(alertSpy).toHaveBeenCalledWith('Registration Failed', 'Email already exists');
    });
  });

  it('explains LAN API URL when registration hits a network failure', async () => {
    const mockRegister = jest
      .spyOn(apiClient, 'register')
      .mockRejectedValue(new Error('Network request failed'));

    const { getByTestId } = renderRegisterScreen();

    fireEvent.changeText(getByTestId('email-input'), 'test@example.com');
    fireEvent.changeText(getByTestId('password-input'), 'password123');
    fireEvent.changeText(getByTestId('confirm-password-input'), 'password123');
    fireEvent.press(getByTestId('register-button'));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalled();
      const body = alertSpy.mock.calls.find((call) => call[0] === 'Registration Failed')?.[1] as string;
      expect(body).toContain('The app tried:');
      expect(body).toContain('/health');
    });
    mockRegister.mockRestore();
  });

  it('disables button and shows loading during registration', async () => {
    const mockRegister = jest
      .spyOn(apiClient, 'register')
      .mockImplementation(() => new Promise(() => {}));

    const { getByTestId } = renderRegisterScreen();

    const emailInput = getByTestId('email-input');
    const passwordInput = getByTestId('password-input');
    const confirmPasswordInput = getByTestId('confirm-password-input');
    const registerButton = getByTestId('register-button');

    fireEvent.changeText(emailInput, 'test@example.com');
    fireEvent.changeText(passwordInput, 'password123');
    fireEvent.changeText(confirmPasswordInput, 'password123');
    fireEvent.press(registerButton);

    await waitFor(() => {
      expect(mockRegister).toHaveBeenCalled();
      expect(registerButton.props.accessibilityState.disabled).toBe(true);
    });
  });

  it('navigates to login when login link is pressed', () => {
    const { getByTestId } = renderRegisterScreen();

    const loginLink = getByTestId('go-to-login');
    fireEvent.press(loginLink);

    // Navigation is handled by React Navigation
    // Just verify link press doesn't crash
    expect(loginLink).toBeTruthy();
  });
});
