type DurableStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export class AuthStoragePersistenceError extends Error {
  readonly cause?: unknown;

  constructor(
    readonly operation: 'read' | 'write' | 'remove',
    readonly storageKey: string,
    cause?: unknown,
  ) {
    super(`Auth session ${operation} was not durably acknowledged`);
    this.name = 'AuthStoragePersistenceError';
    this.cause = cause;
  }
}

function storageFailure(
  operation: AuthStoragePersistenceError['operation'],
  key: string,
  cause?: unknown,
) {
  return new AuthStoragePersistenceError(operation, key, cause);
}

/**
 * Reads the browser store on every access so storage events and other tabs stay
 * authoritative, and verifies writes/removals before acknowledging them.
 */
export function createDurableAuthStorage(
  resolveStorage: () => DurableStorage = () => globalThis.localStorage,
) {
  return {
    getItem(key: string): string | null {
      try {
        return resolveStorage().getItem(key);
      } catch (cause) {
        throw storageFailure('read', key, cause);
      }
    },

    setItem(key: string, value: string): void {
      try {
        const storage = resolveStorage();
        storage.setItem(key, value);
        if (storage.getItem(key) !== value) throw storageFailure('write', key);
      } catch (cause) {
        if (cause instanceof AuthStoragePersistenceError) throw cause;
        throw storageFailure('write', key, cause);
      }
    },

    removeItem(key: string): void {
      try {
        const storage = resolveStorage();
        storage.removeItem(key);
        if (storage.getItem(key) !== null) throw storageFailure('remove', key);
      } catch (cause) {
        if (cause instanceof AuthStoragePersistenceError) throw cause;
        throw storageFailure('remove', key, cause);
      }
    },
  };
}
