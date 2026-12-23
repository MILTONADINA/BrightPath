/**
 * PB-14: the mobile money status reads are served by the published
 * GET /api/v1/integrations/provider/{provider}, which answers the integration
 * view or null when the provider is not configured.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get } }));

import {
  checkAirtelConfigured,
  checkMtnConfigured,
} from '@/lib/api/communication/integrations-and-workflows';

describe.each([
  ['airtel', checkAirtelConfigured],
  ['mtn', checkMtnConfigured],
])('PB-14 %s status reads the published provider operation', (provider, check) => {
  // A block body: a returned mock would be run by vitest as a teardown hook.
  beforeEach(() => {
    get.mockReset();
  });

  it('PB-14 reports an active integration as configured', async () => {
    get.mockResolvedValue({ data: { provider, is_active: true } });
    await expect(check()).resolves.toBe(true);
    expect(get).toHaveBeenCalledExactlyOnceWith(`/integrations/provider/${provider}`);
  });

  it.each([null, { is_active: false }, { is_active: null }])(
    'PB-14 reports the answer %j as not configured',
    async (data) => {
      get.mockResolvedValue({ data });
      await expect(check()).resolves.toBe(false);
    }
  );

  it.each([401, 403])('PB-14 keeps a %i refusal a refusal', async (status) => {
    const failure = Object.assign(new Error('refused'), { response: { status } });
    get.mockRejectedValue(failure);
    await expect(check()).rejects.toBe(failure);
  });
});
