import { describe, expect, it } from 'vitest';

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

describe('durable Supabase auth storage', () => {
  it('propagates a rejected session write instead of acknowledging persistence', () => {
    const { storage } = memoryStorage();
    storage.setItem = () => {
      throw new DOMException('quota exceeded', 'QuotaExceededError');
    };
    const adapter = createDurableAuthStorage(() => storage);

    expect(() => adapter.setItem('auth-token', 'session')).toThrow(
      expect.objectContaining({
        name: 'AuthStoragePersistenceError',
        operation: 'write',
        storageKey: 'auth-token',
      }),
    );
    expect(storage.getItem('auth-token')).toBeNull();
  });

  it('rejects a removal that the durable store did not perform', () => {
    const { storage } = memoryStorage({ 'auth-token': 'session' });
    storage.removeItem = () => undefined;
    const adapter = createDurableAuthStorage(() => storage);

    expect(() => adapter.removeItem('auth-token')).toThrow(
      expect.objectContaining({
        name: 'AuthStoragePersistenceError',
        operation: 'remove',
        storageKey: 'auth-token',
      }),
    );
    expect(storage.getItem('auth-token')).toBe('session');
  });

  it('reads the current durable value rather than a stale in-memory cache', () => {
    const { storage, values } = memoryStorage({ 'auth-token': 'first-session' });
    const adapter = createDurableAuthStorage(() => storage);

    expect(adapter.getItem('auth-token')).toBe('first-session');
    values.set('auth-token', 'session-from-another-tab');
    expect(adapter.getItem('auth-token')).toBe('session-from-another-tab');
  });

  it('acknowledges verified writes and removals', () => {
    const { storage } = memoryStorage();
    const adapter = createDurableAuthStorage(() => storage);

    adapter.setItem('auth-token', 'session');
    expect(adapter.getItem('auth-token')).toBe('session');
    adapter.removeItem('auth-token');
    expect(adapter.getItem('auth-token')).toBeNull();
  });
});
