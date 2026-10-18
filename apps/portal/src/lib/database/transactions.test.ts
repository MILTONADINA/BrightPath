import { beforeEach, describe, expect, it, vi } from 'vitest';
import { backendApi } from '@/lib/api/backend-api-client';
import { checkIdempotency, recordIdempotency } from './transactions';

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { post: vi.fn() },
}));

describe('transaction idempotency failures', () => {
  beforeEach(() => vi.clearAllMocks());

  it('does not convert a reservation failure into permission to execute', async () => {
    vi.mocked(backendApi.post).mockRejectedValueOnce(new Error('offline'));
    await expect(checkIdempotency('key-1', 'tenant-1')).rejects.toThrow(
      'offline',
    );
  });

  it('does not hide a failed completion record', async () => {
    vi.mocked(backendApi.post).mockRejectedValueOnce(new Error('write failed'));
    await expect(
      recordIdempotency('key-1', 'tenant-1', { ok: true }),
    ).rejects.toThrow('write failed');
  });
});
