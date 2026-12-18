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

describe('transaction idempotency wire (backend FinanceIdempotencyController)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('check posts the key to /finance/idempotency/check and returns the server verdict unchanged', async () => {
    vi.mocked(backendApi.post).mockResolvedValueOnce({
      data: { executed: true, result: { invoiceId: 'inv-1' } },
    });
    await expect(checkIdempotency('key-1', 'tenant-1')).resolves.toEqual({
      executed: true,
      result: { invoiceId: 'inv-1' },
    });
    expect(backendApi.post).toHaveBeenCalledTimes(1);
    // tenant_id is deprecated and ignored server-side (tenant comes from the session); it is still sent verbatim.
    expect(backendApi.post).toHaveBeenCalledWith('/finance/idempotency/check', {
      key: 'key-1',
      tenant_id: 'tenant-1',
    });
  });

  it('an unexecuted key is reported as not executed', async () => {
    vi.mocked(backendApi.post).mockResolvedValueOnce({ data: { executed: false } });
    await expect(checkIdempotency('key-2', 'tenant-1')).resolves.toEqual({ executed: false });
  });

  it('record posts the key and the memoized result to /finance/idempotency/record', async () => {
    vi.mocked(backendApi.post).mockResolvedValueOnce({ data: {} });
    await expect(recordIdempotency('key-1', 'tenant-1', { ok: true })).resolves.toBeUndefined();
    expect(backendApi.post).toHaveBeenCalledTimes(1);
    expect(backendApi.post).toHaveBeenCalledWith('/finance/idempotency/record', {
      key: 'key-1',
      tenant_id: 'tenant-1',
      result: { ok: true },
    });
  });
});
