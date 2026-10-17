/**
 * checkDuplicatePayment — the duplicate-transaction interlock must not answer
 * "no duplicate" when it never got an answer (INV-TRUTH-001).
 *
 * The sole consumer (components/fees/DuplicatePaymentDetector.tsx) renders its
 * destructive "Duplicate Transaction ID Detected" alert only when this resolves
 * truthy. Swallowing a 500/403 into the same `null` the endpoint returns for
 * "nothing found" therefore suppressed the warning entirely, and the clerk
 * recorded a second payment row for a transaction already credited.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { checkDuplicatePayment } from '@/lib/api/financial';

describe('checkDuplicatePayment fails closed', () => {
  beforeEach(() => vi.clearAllMocks());

  it('resolves null ONLY when the backend looked and found nothing', async () => {
    mockGet.mockResolvedValue({ data: null });
    await expect(checkDuplicatePayment('TXN-1', 'mpesa')).resolves.toBeNull();
    expect(mockGet).toHaveBeenCalledWith('/finance/payments/check-duplicate', {
      params: { transactionId: 'TXN-1', paymentMethod: 'mpesa' },
    });
  });

  it('returns the existing payment when the backend found one', async () => {
    const dup = { id: 'pay-1', amount: 5000, status: 'completed' };
    mockGet.mockResolvedValue({ data: dup });
    await expect(checkDuplicatePayment('TXN-2', 'mpesa')).resolves.toEqual(dup);
  });

  it('rejects when the lookup 500s instead of reporting "no duplicate"', async () => {
    mockGet.mockRejectedValue(new Error('Request failed with status code 500'));
    await expect(checkDuplicatePayment('TXN-3', 'mpesa')).rejects.toThrow(
      /500/,
    );
  });

  it('rejects when the caller is not authorised to run the check (403)', async () => {
    const forbidden = Object.assign(new Error('Forbidden'), {
      response: { status: 403 },
    });
    mockGet.mockRejectedValue(forbidden);
    await expect(checkDuplicatePayment('TXN-4', 'card')).rejects.toBe(forbidden);
  });
});
