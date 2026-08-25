import { beforeEach, describe, expect, it, vi } from 'vitest';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get },
}));

import { getTenantSubscription } from '@/lib/entitlements/planService';

describe('getTenantSubscription truth semantics', () => {
  beforeEach(() => {
    get.mockReset();
  });

  it('returns null only when the authoritative response says no subscription', async () => {
    get.mockResolvedValue({ data: null });
    await expect(getTenantSubscription('tenant-1')).resolves.toBeNull();
  });

  it('propagates an outage instead of converting it into no subscription', async () => {
    get.mockRejectedValue(new Error('subscription unavailable'));
    await expect(getTenantSubscription('tenant-1')).rejects.toThrow(
      'subscription unavailable',
    );
  });
});
