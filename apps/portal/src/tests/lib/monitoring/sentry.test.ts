/**
 * Tests for src/lib/monitoring/sentry.ts
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// INV-SEC-029: initSentry only starts the SDK when the recorded telemetry
// decision permits Sentry AND the build enables it. The shipped decision is
// pending, so the tests that expect a boot opt in through this mutable record
// (the gate itself is proven in src/tests/lib/telemetry/).
const decisionState = vi.hoisted(() => ({
  current: { status: 'PENDING' } as { status: string; permitted?: string[] },
}));

vi.mock('@/lib/telemetry/telemetry-decision', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/lib/telemetry/telemetry-decision')>();
  return {
    ...actual,
    get TELEMETRY_DECISION() {
      return decisionState.current;
    },
  };
});

vi.mock('@sentry/browser', () => ({
  captureException: vi.fn(),
  init: vi.fn(),
  setUser: vi.fn(),
  setTag: vi.fn(),
  withScope: vi.fn((callback) => callback({ setExtras: vi.fn() })),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));

import { initSentry, setSentryUser, clearSentryUser } from '@/lib/monitoring/sentry';

beforeEach(() => {
  vi.clearAllMocks();
  decisionState.current = { status: 'PENDING' };
});

// ------------------------------------------------------------------ initSentry
describe('initSentry', () => {
  it('resolves without throwing in DEV (default test env)', async () => {
    // In vitest import.meta.env.DEV is true by default → early return
    await expect(initSentry()).resolves.toBeUndefined();
  });

  it('is callable multiple times without throwing', async () => {
    // A DSN is present, so the ONLY thing keeping the SDK from booting is the
    // DEV guard. Assert the guard holds however many times we call in.
    vi.stubEnv('VITE_SENTRY_DSN', 'https://abc123@o1.ingest.sentry.io/1');
    try {
      const Sentry = await import('@sentry/browser');
      await expect(initSentry()).resolves.toBeUndefined();
      await expect(initSentry()).resolves.toBeUndefined();
      expect(Sentry.init).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('boots the SDK in DEV only when VITE_SENTRY_FORCE_DEV=true', async () => {
    decisionState.current = { status: 'DECIDED', permitted: ['sentry'] };
    vi.stubEnv('VITE_TELEMETRY_SENTRY_ENABLED', 'true');
    vi.stubEnv('VITE_SENTRY_DSN', 'https://abc123@o1.ingest.sentry.io/1');
    vi.stubEnv('VITE_SENTRY_FORCE_DEV', 'true');
    try {
      const Sentry = await import('@sentry/browser');
      await initSentry();
      expect(Sentry.init).toHaveBeenCalledTimes(1);
      expect(vi.mocked(Sentry.init).mock.calls[0][0]).toEqual(
        expect.objectContaining({ dsn: 'https://abc123@o1.ingest.sentry.io/1' })
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('does not boot even in forced DEV while the telemetry decision is pending', async () => {
    vi.stubEnv('VITE_TELEMETRY_SENTRY_ENABLED', 'true');
    vi.stubEnv('VITE_SENTRY_DSN', 'https://abc123@o1.ingest.sentry.io/1');
    vi.stubEnv('VITE_SENTRY_FORCE_DEV', 'true');
    try {
      const Sentry = await import('@sentry/browser');
      await initSentry();
      expect(Sentry.init).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('never boots the SDK when the DSN is a placeholder', async () => {
    decisionState.current = { status: 'DECIDED', permitted: ['sentry'] };
    vi.stubEnv('VITE_TELEMETRY_SENTRY_ENABLED', 'true');
    vi.stubEnv('VITE_SENTRY_DSN', '<your-dsn-here>');
    vi.stubEnv('VITE_SENTRY_FORCE_DEV', 'true');
    try {
      const Sentry = await import('@sentry/browser');
      await initSentry();
      expect(Sentry.init).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

// ------------------------------------------------------------------ setSentryUser
describe('setSentryUser', () => {
  it('resolves without throwing', async () => {
    await expect(setSentryUser('user-123', 'tenant-456')).resolves.toBeUndefined();
  });

  it('accepts any string userId and tenantId', async () => {
    await expect(setSentryUser('u1', 't1')).resolves.toBeUndefined();
    await expect(setSentryUser('u-uuid-abc', 'tenant-uuid-xyz')).resolves.toBeUndefined();
  });
});

// ------------------------------------------------------------------ clearSentryUser
describe('clearSentryUser', () => {
  it('resolves without throwing', async () => {
    await expect(clearSentryUser()).resolves.toBeUndefined();
  });

  it('is idempotent — can be called multiple times', async () => {
    const Sentry = await import('@sentry/browser');
    await clearSentryUser();
    await clearSentryUser();
    // Every call must actually clear the user; a no-op second call would leave
    // the previous user attached to later events.
    expect(Sentry.setUser).toHaveBeenCalledTimes(2);
    expect(Sentry.setUser).toHaveBeenNthCalledWith(1, null);
    expect(Sentry.setUser).toHaveBeenNthCalledWith(2, null);
  });
});

// ------------------------------------------------------------------ PII scrubbing logic (unit)
describe('PII scrubbing via beforeSend', () => {
  it('setSentryUser does NOT include email in the call (no PII)', async () => {
    const Sentry = await import('@sentry/browser');

    await setSentryUser('user-id', 'tenant-id');

    // setUser IS called — the DEV early return lives in initSentry, not here.
    // Looping over mock.calls and asserting only "if it was called" would pass
    // just as happily if the call vanished.
    expect(Sentry.setUser).toHaveBeenCalledTimes(1);
    const userObj = vi.mocked(Sentry.setUser).mock.calls[0][0];
    expect(userObj).toEqual({ id: 'user-id' });
    // Key-level, not toEqual-level: an `email: undefined` field would slip past
    // toEqual but still ship a PII-shaped key to Sentry.
    expect(Object.keys(userObj as Record<string, unknown>)).toEqual(['id']);
    expect(Sentry.setTag).toHaveBeenCalledWith('tenant_id', 'tenant-id');
  });
});
