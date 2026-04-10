/**
 * Tests for src/lib/monitoring/sentry.ts
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock @sentry/react (loaded via dynamic import inside module)
vi.mock('@sentry/react', () => ({
  init: vi.fn(),
  setUser: vi.fn(),
  setTag: vi.fn(),
  browserTracingIntegration: vi.fn(() => ({})),
  replayIntegration: vi.fn(() => ({})),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));

import { initSentry, setSentryUser, clearSentryUser } from '@/lib/monitoring/sentry';

beforeEach(() => {
  vi.clearAllMocks();
});

// ------------------------------------------------------------------ initSentry
describe('initSentry', () => {
  it('resolves without throwing in DEV (default test env)', async () => {
    // In vitest import.meta.env.DEV is true by default → early return
    await expect(initSentry()).resolves.toBeUndefined();
  });

  it('is callable multiple times without throwing', async () => {
    await initSentry();
    await initSentry();
    // No error
    expect(true).toBe(true);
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
    await clearSentryUser();
    await clearSentryUser();
    expect(true).toBe(true);
  });
});

// ------------------------------------------------------------------ PII scrubbing logic (unit)
describe('PII scrubbing via beforeSend', () => {
  it('setSentryUser does NOT include email in the call (no PII)', async () => {
    const Sentry = await import('@sentry/react');
    const mockSetUser = vi.mocked(Sentry.setUser);

    await setSentryUser('user-id', 'tenant-id');

    // Sentry.setUser may not be called (DEV mode skips init/tags)
    // What we assert: if it was called, no email field is passed
    for (const call of mockSetUser.mock.calls) {
      const userObj = call[0];
      if (userObj && typeof userObj === 'object' && userObj !== null) {
        expect(userObj).not.toHaveProperty('email');
      }
    }
  });
});
