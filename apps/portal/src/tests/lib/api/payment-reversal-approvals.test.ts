/**
 * Tests for the approver API calls in lib/api/financial/payment-reversals.ts.
 *
 * Asserts the queue request sends the page bounds, decisions use the decision
 * routes, and reject sends the trimmed reason in the field the backend reads.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import {
  approvePaymentReversal,
  listPendingPaymentReversals,
  rejectPaymentReversal,
} from '@/lib/api/financial/payment-reversals';

const REVERSAL = '55555555-5555-4555-8555-555555555555';

describe('payment reversal approver API', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockGet.mockResolvedValue({ data: { items: [], total: 0, limit: 25, offset: 0 } });
    mockPost.mockResolvedValue({ data: { id: REVERSAL } });
  });

  it('lists the pending queue with the requested page bounds', async () => {
    await listPendingPaymentReversals({ limit: 25, offset: 50 });
    expect(mockGet).toHaveBeenCalledWith('/finance/payment-reversals/pending', {
      params: { limit: 25, offset: 50 },
    });
  });

  it('approves without a body when no note is given', async () => {
    await approvePaymentReversal(REVERSAL);
    expect(mockPost).toHaveBeenCalledWith(
      `/finance/payment-reversals/${REVERSAL}/approve`,
      {},
    );
  });

  it('approves with the trimmed note when one is given', async () => {
    await approvePaymentReversal(REVERSAL, '  Bank advice checked  ');
    expect(mockPost).toHaveBeenCalledWith(
      `/finance/payment-reversals/${REVERSAL}/approve`,
      { note: 'Bank advice checked' },
    );
  });

  it('rejects with the trimmed reason in the note field', async () => {
    await rejectPaymentReversal(REVERSAL, '  Duplicate entry  ');
    expect(mockPost).toHaveBeenCalledWith(
      `/finance/payment-reversals/${REVERSAL}/reject`,
      { note: 'Duplicate entry' },
    );
  });
});
