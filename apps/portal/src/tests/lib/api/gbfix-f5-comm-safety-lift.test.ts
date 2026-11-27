import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));

import { backendApi } from '@/lib/api/backendApi';
import { liftUserBlock } from '@/lib/api/comm-safety';

const INTENT = '55555555-5555-4555-8555-555555555555';

describe('GBFIX-F5 liftUserBlock sends one FR-026 intent', () => {
  beforeEach(() => vi.mocked(backendApi.patch).mockReset());

  it('GBFIX-F5-portal-lift: intent_id is a body field and the Idempotency-Key header', async () => {
    vi.mocked(backendApi.patch).mockResolvedValue({ data: { id: 'b-1', state: 'lifted', version: 2 } } as never);
    const out = await liftUserBlock('b-1', 1, INTENT);
    expect(out).toMatchObject({ state: 'lifted' });
    expect(backendApi.patch).toHaveBeenCalledWith(
      '/communication/user-blocks/b-1',
      { intent_id: INTENT, base_version: 1 },
      { headers: { 'Idempotency-Key': INTENT } },
    );
  });
});
