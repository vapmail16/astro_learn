import { Alert } from 'react-native';
import { confirmDestructiveAsync } from '../confirmDialog';

describe('confirmDestructiveAsync', () => {
  it('returns true when Delete pressed (Alert path)', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      const delBtn = buttons?.find((b) => b.text === 'Delete');
      delBtn?.onPress?.();
    });

    await expect(confirmDestructiveAsync('Delete item?', 'Are you sure?')).resolves.toBe(true);

    jest.restoreAllMocks();
  });

  it('returns false when Cancel pressed (Alert path)', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      const cancelBtn = buttons?.find((b) => b.text === 'Cancel');
      cancelBtn?.onPress?.();
    });

    await expect(confirmDestructiveAsync('Delete item?', 'Are you sure?')).resolves.toBe(false);

    jest.restoreAllMocks();
  });

  it('uses window.confirm when NODE_ENV is not test', async () => {
    const prevEnv = process.env.NODE_ENV;
    const confirmMock = jest.fn(() => true);
    let confirmFromIsolatedModule: (a: string, b: string) => Promise<boolean>;

    jest.isolateModules(() => {
      process.env.NODE_ENV = 'development';
      globalThis.window = { confirm: confirmMock } as Window & typeof globalThis;
      // Bundled TS under Jest resolves as CommonJS-compatible require().
      confirmFromIsolatedModule =
        (require('../confirmDialog') as typeof import('../confirmDialog')).confirmDestructiveAsync;
    });

    await expect(
      confirmFromIsolatedModule!('Title line', 'Message line')
    ).resolves.toBe(true);

    expect(confirmMock).toHaveBeenCalledWith('Title line\n\nMessage line');

    process.env.NODE_ENV = prevEnv;

    Reflect.deleteProperty(globalThis, 'window');

    jest.resetModules();
  });
});
