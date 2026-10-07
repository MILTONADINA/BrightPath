/**
 * INV-AUTHZ-034 — under profile-driven navigation a release refusal is "not
 * available in this release", not an incident: no error toast, no error-level
 * log, and a request to refresh the projection (except for discovery's own
 * refusal). With the build flag off the transport behaves as it always did.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const toastError = vi.hoisted(() => vi.fn());
const logger = vi.hoisted(() => ({ warn: vi.fn(), error: vi.fn(), log: vi.fn() }));

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: { access_token: 'token' } }, error: null }),
      refreshSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
  },
}));
vi.mock('@/lib/config', () => ({ getConfig: () => ({ api: { timeout: 10000 } }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: logger }));
vi.mock('sonner', () => ({ toast: { error: toastError } }));

import { backendApi } from '@/lib/api/backend-api-client';
import {
  RELEASE_AUTHORITY_REFUSAL_CODE,
  RELEASE_DISCOVERY_PATH,
  subscribeToReleaseRefusal,
} from '@/lib/release/release-refusal';

const refusalBody = { success: false, error: { code: RELEASE_AUTHORITY_REFUSAL_CODE, message: 'm' } };

async function fail(url: string, status: number, data: unknown) {
  const adapter = vi.fn(async (config: unknown) => {
    throw { response: { status, data }, config };
  });
  await expect(backendApi.get(url, { adapter })).rejects.toBeDefined();
}

describe('the transport and release refusals', () => {
  const refused = vi.fn();
  let unsubscribe: () => void;

  beforeEach(() => {
    toastError.mockClear();
    logger.warn.mockClear();
    logger.error.mockClear();
    refused.mockClear();
    unsubscribe = subscribeToReleaseRefusal(refused);
  });

  afterEach(() => {
    unsubscribe();
    vi.unstubAllEnvs();
  });

  describe('with profile-driven navigation on', () => {
    beforeEach(() => vi.stubEnv('VITE_RELEASE_DISCOVERY', 'true'));

    it('treats a refusal as "not available": no toast, no error log, a refresh request', async () => {
      await fail('/attendance/records', 503, refusalBody);
      expect(toastError).not.toHaveBeenCalled();
      expect(logger.error).not.toHaveBeenCalled();
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining('Refused by the active release: GET /attendance/records'),
      );
      expect(refused).toHaveBeenCalledTimes(1);
    });

    it('does not ask for a refresh when discovery itself is refused', async () => {
      await fail(RELEASE_DISCOVERY_PATH, 503, refusalBody);
      expect(toastError).not.toHaveBeenCalled();
      expect(logger.error).not.toHaveBeenCalled();
      expect(refused).not.toHaveBeenCalled();
    });

    it('still reports a 503 that is not a release refusal as an incident', async () => {
      await fail('/attendance/records', 503, { error: { code: 'SERVICE_UNAVAILABLE' } });
      expect(toastError).toHaveBeenCalledTimes(1);
      expect(logger.error).toHaveBeenCalledTimes(1);
      expect(refused).not.toHaveBeenCalled();
    });

    it('still reports an ordinary server error as an incident', async () => {
      await fail('/attendance/records', 500, { error: { code: 'INTERNAL_SERVER_ERROR' } });
      expect(toastError).toHaveBeenCalledTimes(1);
      expect(logger.error).toHaveBeenCalledTimes(1);
      expect(refused).not.toHaveBeenCalled();
    });
  });

  describe('with profile-driven navigation off', () => {
    it('is unchanged: a refusal is an ordinary server error and nothing is signalled', async () => {
      await fail('/attendance/records', 503, refusalBody);
      expect(toastError).toHaveBeenCalledTimes(1);
      expect(logger.error).toHaveBeenCalledTimes(1);
      expect(refused).not.toHaveBeenCalled();
    });
  });
});
