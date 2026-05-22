import { Alert } from 'react-native';

function useBrowserConfirm(): boolean {
  return (
    typeof process !== 'undefined' &&
    process.env.NODE_ENV !== 'test' &&
    typeof window !== 'undefined' &&
    typeof window.confirm === 'function'
  );
}

/**
 * Destructive OK/Cancel. On browsers (Expo web), `Alert.alert` multi-button dialogs are unreliable;
 * use `window.confirm` outside Jest.
 */
export function confirmDestructiveAsync(title: string, message: string): Promise<boolean> {
  if (useBrowserConfirm()) {
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Delete', style: 'destructive', onPress: () => resolve(true) },
    ]);
  });
}
