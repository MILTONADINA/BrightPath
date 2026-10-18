/**
 * INV-SEC-032 — the portal must not tell a user "our team has been notified"
 * unless optional diagnostics are actually permitted in this build.
 *
 * The notice is raised by the shared transport's `serverError` event for every
 * 5xx response, so each case sends a real 500 through the production client.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const decisionState = vi.hoisted(() => ({
  current: { status: 'PENDING' } as { status: string; permitted?: string[] },
}));
const toastError = vi.hoisted(() => vi.fn());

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

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: { session: { access_token: 'token' } },
        error: null,
      }),
      refreshSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
  },
}));

vi.mock('@/lib/config', () => ({ getConfig: () => ({ api: { timeout: 10000 } }) }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { error: toastError } }));

import { backendApi } from '@/lib/api/backend-api-client';

async function failWith500() {
  const adapter = vi.fn(async (config: unknown) => {
    throw { response: { status: 500, data: {} }, config };
  });
  await expect(backendApi.get('/anything', { adapter })).rejects.toBeDefined();
}

describe('the server-error notice', () => {
  beforeEach(() => {
    toastError.mockClear();
    decisionState.current = { status: 'PENDING' };
    vi.unstubAllEnvs();
  });

  it('claims no notification while optional diagnostics are not permitted', async () => {
    vi.stubEnv('VITE_TELEMETRY_SENTRY_ENABLED', 'true');
    await failWith500();
    expect(toastError).toHaveBeenCalledTimes(1);
    expect(toastError).toHaveBeenCalledWith('Something went wrong. Please try again.');
  });

  it('claims no notification when the decision permits Sentry but the build does not enable it', async () => {
    decisionState.current = { status: 'DECIDED', permitted: ['sentry'] };
    await failWith500();
    expect(toastError).toHaveBeenCalledWith('Something went wrong. Please try again.');
  });

  it('keeps the notification wording when diagnostics are permitted and enabled', async () => {
    decisionState.current = { status: 'DECIDED', permitted: ['sentry'] };
    vi.stubEnv('VITE_TELEMETRY_SENTRY_ENABLED', 'true');
    await failWith500();
    expect(toastError).toHaveBeenCalledTimes(1);
    expect(toastError).toHaveBeenCalledWith('Something went wrong. Our team has been notified.');
  });
});
