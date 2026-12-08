import {
  BROWSER_KEYS,
  custodyPhysicalKey,
  type BrowserKey,
  type BrowserEntry,
  type BrowserDraftScope,
  type TourPreferenceKey,
  type ThemePreferenceKey,
} from './browser-store-keys';
import { createBrowserPurges } from './browser-store-purge';
import { createBrowserDatabasePurges } from './browser-store-database-purge';
export type { BrowserKey, TourPreferenceKey, ThemePreferenceKey } from './browser-store-keys';

type DurableStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type StoreKind = (typeof BROWSER_KEYS)[BrowserKey][0];

function resolveStore(kind: StoreKind): Storage {
  switch (kind) {
    case 'local':
      return localStorage;
    case 'session':
      return sessionStorage;
    case 'windowSession':
      return window.sessionStorage;
    case 'optionalLocal':
      return globalThis.localStorage;
    case 'optionalSession':
      return globalThis.sessionStorage;
  }
}

function entry(key: string | (() => string), resolve: () => DurableStorage): BrowserEntry {
  const physicalKey = () => (typeof key === 'function' ? key() : key);
  return {
    getItem: () => resolve().getItem(physicalKey()),
    setItem: (value) => {
      resolve().setItem(physicalKey(), value);
    },
    removeItem: () => {
      resolve().removeItem(physicalKey());
    },
  };
}

function optionalEntry(key: string, resolve: () => DurableStorage | undefined): BrowserEntry {
  return {
    getItem: () => resolve()?.getItem(key) ?? null,
    setItem: (value) => {
      resolve()?.setItem(key, value);
    },
    removeItem: () => {
      resolve()?.removeItem(key);
    },
  };
}

function fixed(key: BrowserKey, capture = false): BrowserEntry {
  if (!Object.prototype.hasOwnProperty.call(BROWSER_KEYS, key))
    throw new TypeError('Unapproved browser key');
  const [kind, physicalKey] = BROWSER_KEYS[key];
  if (capture) {
    const store = resolveStore(kind);
    return entry(physicalKey, () => store);
  }
  return kind === 'optionalLocal' || kind === 'optionalSession'
    ? optionalEntry(physicalKey, () => resolveStore(kind))
    : entry(physicalKey, () => resolveStore(kind));
}

function safeSessionEntry(key: string): BrowserEntry | null {
  try {
    const store = typeof window !== 'undefined' ? window.sessionStorage : null;
    return store ? entry(key, () => store) : null;
  } catch {
    return null;
  }
}

/** The only browser-store owner. No arbitrary key or raw handle leaves this API. */
export const browserStore = {
  getItem: (key: BrowserKey) => fixed(key).getItem(),
  setItem: (key: BrowserKey, value: string) => fixed(key).setItem(value),
  removeItem: (key: BrowserKey) => fixed(key).removeItem(),
  tour(key: TourPreferenceKey): BrowserEntry {
    if (
      !['guided-tour-completed', 'feature-tour-completed', 'onboarding-tour-completed'].includes(
        key
      )
    )
      throw new TypeError('Unapproved tour key');
    return entry(key, () => localStorage);
  },
  theme(key: ThemePreferenceKey): Pick<BrowserEntry, 'removeItem'> {
    if (!['vite-ui-theme', 'school-hub-theme'].includes(key))
      throw new TypeError('Unapproved theme key');
    return { removeItem: () => localStorage.removeItem(key) };
  },
  userTours: (userId: string) => entry(`brightpath_tours_${userId}`, () => localStorage),
  onboardingDraft: (userId: string, persona: string) =>
    entry(`onboarding_draft_${userId}_${persona}`, () => localStorage),
  refundIntent: (paymentId: string, amount: string) =>
    optionalEntry(
      `brightpath:stripe-refund:${paymentId}:${amount}`,
      () => globalThis.sessionStorage
    ),
  attendanceIntent: (sessionId: string) =>
    safeSessionEntry(`bp.attendance.commit-intent.${sessionId}`),
  exitIntent: (itemId: string) => safeSessionEntry(`bp.employment.exit-item.${itemId}`),
  custodyDraft(scope: BrowserDraftScope): BrowserEntry | undefined {
    try {
      const store = typeof localStorage === 'undefined' ? undefined : localStorage;
      return store
        ? entry(
            () => custodyPhysicalKey(scope),
            () => store
          )
        : undefined;
    } catch {
      return undefined;
    }
  },
  examView(viewKey: 'exam_periods' | 'exam_timetable'): BrowserEntry | null {
    if (!['exam_periods', 'exam_timetable'].includes(viewKey))
      throw new TypeError('Unapproved view key');
    try {
      const store =
        typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
      return store ? entry(`bp.tertiaryExamView.v1:${viewKey}`, () => store) : null;
    } catch {
      return null;
    }
  },
  auditQueue(): BrowserEntry {
    if (typeof window === 'undefined' || !window.localStorage)
      throw new Error('Durable security-audit storage is unavailable');
    const store = window.localStorage;
    return entry('brightpath_security_audit_queue_v1', () => store);
  },
};

export const browserPurge = createBrowserPurges((area) =>
  area === 'localStorage'
    ? typeof localStorage === 'undefined'
      ? undefined
      : localStorage
    : typeof sessionStorage === 'undefined'
      ? undefined
      : sessionStorage
);

/** Closed delete-only database operations. Callers retain their logging/recovery policy. */
export function browserDatabasePurge(logger: { warn(message: string, error?: unknown): void }) {
  return createBrowserDatabasePurges(
    () => (typeof indexedDB === 'undefined' ? undefined : indexedDB),
    logger
  );
}

export class AuthStoragePersistenceError extends Error {
  /** The underlying storage failure (set by hand: Error cause is outside the ES2020 build lib). */
  readonly cause?: unknown;

  constructor(
    readonly operation: 'read' | 'write' | 'remove',
    readonly storageKey: string,
    options?: { cause?: unknown }
  ) {
    super(`Auth session ${operation} was not durably acknowledged`);
    this.name = 'AuthStoragePersistenceError';
    if (options && 'cause' in options) this.cause = options.cause;
  }
}

function storageFailure(
  operation: AuthStoragePersistenceError['operation'],
  key: string,
  cause?: unknown
) {
  return new AuthStoragePersistenceError(operation, key, { cause });
}

/**
 * Reads the browser store on every access so storage events and other tabs stay
 * authoritative, and verifies writes/removals before acknowledging them.
 */
export function createDurableAuthStorage() {
  const resolveStorage = (key: BrowserKey) => fixed(key, true);
  return {
    getItem(key: BrowserKey): string | null {
      try {
        return resolveStorage(key).getItem();
      } catch (cause) {
        throw storageFailure('read', key, cause);
      }
    },

    setItem(key: BrowserKey, value: string): void {
      try {
        const storage = resolveStorage(key);
        storage.setItem(value);
        if (storage.getItem() !== value) throw storageFailure('write', key);
      } catch (cause) {
        if (cause instanceof AuthStoragePersistenceError) throw cause;
        throw storageFailure('write', key, cause);
      }
    },

    removeItem(key: BrowserKey): void {
      try {
        const storage = resolveStorage(key);
        storage.removeItem();
        if (storage.getItem() !== null) throw storageFailure('remove', key);
      } catch (cause) {
        if (cause instanceof AuthStoragePersistenceError) throw cause;
        throw storageFailure('remove', key, cause);
      }
    },
  };
}
