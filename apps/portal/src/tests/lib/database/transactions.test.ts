import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockPost = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import { checkIdempotency, recordIdempotency } from '@/lib/database/transactions';

describe('transactions (idempotency utilities)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ------------------------------------------------------------------ checkIdempotency
  describe('checkIdempotency', () => {
    it('posts to /finance/idempotency/check with key and tenant_id', async () => {
      mockPost.mockResolvedValue({ data: { executed: false } });
      await checkIdempotency('key-001', 'tenant-1');
      expect(mockPost).toHaveBeenCalledWith('/finance/idempotency/check', {
        key: 'key-001',
        tenant_id: 'tenant-1',
      });
    });

    it('returns { executed: false } when not yet processed', async () => {
      mockPost.mockResolvedValue({ data: { executed: false } });
      const result = await checkIdempotency('key-001', 'tenant-1');
      expect(result).toEqual({ executed: false });
    });

    it('returns { executed: true, result } when already processed', async () => {
      const payload = { executed: true, result: { invoiceId: 'inv-123' } };
      mockPost.mockResolvedValue({ data: payload });
      const result = await checkIdempotency('key-001', 'tenant-1');
      expect(result.executed).toBe(true);
      expect(result.result).toEqual({ invoiceId: 'inv-123' });
    });

    it('returns { executed: false } when backend call fails (fail-open)', async () => {
      mockPost.mockRejectedValue(new Error('network error'));
      const result = await checkIdempotency('key-001', 'tenant-1');
      expect(result).toEqual({ executed: false });
    });

    it('does not throw on backend error', async () => {
      mockPost.mockRejectedValue(new Error('timeout'));
      await expect(checkIdempotency('any-key', 'tenant-1')).resolves.toBeDefined();
    });

    it('passes the idempotency key verbatim', async () => {
      mockPost.mockResolvedValue({ data: { executed: false } });
      const key = 'payment-uuid-abc-123-xyz';
      await checkIdempotency(key, 'tenant-1');
      const call = mockPost.mock.calls[0];
      expect(call[1].key).toBe(key);
    });
  });

  // ------------------------------------------------------------------ recordIdempotency
  describe('recordIdempotency', () => {
    it('posts to /finance/idempotency/record with key, tenant_id, result', async () => {
      mockPost.mockResolvedValue({ data: {} });
      await recordIdempotency('key-002', 'tenant-2', { status: 'paid' });
      expect(mockPost).toHaveBeenCalledWith('/finance/idempotency/record', {
        key: 'key-002',
        tenant_id: 'tenant-2',
        result: { status: 'paid' },
      });
    });

    it('resolves without a return value', async () => {
      mockPost.mockResolvedValue({ data: {} });
      const result = await recordIdempotency('key-002', 'tenant-2', { ok: true });
      expect(result).toBeUndefined();
    });

    it('does not throw when backend call fails', async () => {
      mockPost.mockRejectedValue(new Error('server error'));
      await expect(recordIdempotency('key-002', 'tenant-2', {})).resolves.toBeUndefined();
    });

    it('records a null result without throwing', async () => {
      mockPost.mockResolvedValue({ data: {} });
      await expect(recordIdempotency('key-null', 'tenant-1', null)).resolves.toBeUndefined();
    });

    it('records a complex result object', async () => {
      mockPost.mockResolvedValue({ data: {} });
      const result = { invoiceId: 'inv-999', amount: 50000, currency: 'KES' };
      await recordIdempotency('key-complex', 'tenant-3', result);
      const call = mockPost.mock.calls[0];
      expect(call[1].result).toEqual(result);
    });
  });
});
