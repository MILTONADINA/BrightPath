import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDurableAuthStorage } from '@/lib/auth/durable-auth-storage';

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    storage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
      removeItem: (key: string) => void values.delete(key),
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('durable non-credential browser storage', () => {
  it('propagates a rejected write instead of acknowledging persistence', () => {
    const { storage } = memoryStorage();
    storage.setItem = () => {
      throw new DOMException('quota exceeded', 'QuotaExceededError');
    };
    vi.stubGlobal('localStorage', storage);
    const adapter = createDurableAuthStorage();
    expect(() => adapter.setItem('colorMode', 'dark')).toThrow(
      expect.objectContaining({
        name: 'AuthStoragePersistenceError',
        operation: 'write',
        storageKey: 'colorMode',
      })
    );
    expect(storage.getItem('brightpath-color-mode')).toBeNull();
  });

  it('rejects a removal that the durable store did not perform', () => {
    const { storage } = memoryStorage({ 'brightpath-color-mode': 'dark' });
    storage.removeItem = () => undefined;
    vi.stubGlobal('localStorage', storage);
    const adapter = createDurableAuthStorage();
    expect(() => adapter.removeItem('colorMode')).toThrow(
      expect.objectContaining({
        name: 'AuthStoragePersistenceError',
        operation: 'remove',
        storageKey: 'colorMode',
      })
    );
    expect(storage.getItem('brightpath-color-mode')).toBe('dark');
  });

  it('reads the current durable value rather than a stale in-memory cache', () => {
    const { storage, values } = memoryStorage({ 'brightpath-color-mode': 'light' });
    vi.stubGlobal('localStorage', storage);
    const adapter = createDurableAuthStorage();
    expect(adapter.getItem('colorMode')).toBe('light');
    values.set('brightpath-color-mode', 'dark');
    expect(adapter.getItem('colorMode')).toBe('dark');
  });

  it('acknowledges verified writes and removals', () => {
    const { storage } = memoryStorage();
    vi.stubGlobal('localStorage', storage);
    const adapter = createDurableAuthStorage();
    adapter.setItem('colorMode', 'dark');
    expect(adapter.getItem('colorMode')).toBe('dark');
    adapter.removeItem('colorMode');
    expect(adapter.getItem('colorMode')).toBeNull();
  });
});
