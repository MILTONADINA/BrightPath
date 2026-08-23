/**
 * Tests for lib/api/bank-transfer.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  loadBankTransferRequests,
  verifyBankTransferRequest,
  logBankTransferPaymentEvent,
} from '@/lib/api/bank-transfer';
import type { BankTransferRequest } from '@/lib/api/bank-transfer';

const mockRequest: BankTransferRequest = {
  id: 'bt1',
  reference_number: 'REF-001',
  amount: 5000,
  currency: 'KES',
  user_bank_name: 'Equity Bank',
  user_account_name: 'John Doe',
  user_account_number: '1234567890',
  recipient_bank_name: 'KCB',
  recipient_account_name: 'School Ltd',
  recipient_account_number: '0987654321',
  status: 'pending',
  created_at: '2026-01-01T00:00:00Z',
  expires_at: '2026-01-07T00:00:00Z',
};

describe('api/bank-transfer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({ data: {} });
  });

  it('loadBankTransferRequests calls GET /finance/bank-transfers without filter', async () => {
    mockGet.mockResolvedValue({ data: [mockRequest] });
    const result = await loadBankTransferRequests();
    expect(mockGet).toHaveBeenCalledWith('/finance/bank-transfers', { params: undefined });
    expect(result).toHaveLength(1);
    expect(result[0].reference_number).toBe('REF-001');
  });

  it('loadBankTransferRequests passes status param when filter is not "all"', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await loadBankTransferRequests('pending');
    expect(mockGet).toHaveBeenCalledWith('/finance/bank-transfers', {
      params: { status: 'pending' },
    });
  });

  it('loadBankTransferRequests omits status param when filter is "all"', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await loadBankTransferRequests('all');
    expect(mockGet).toHaveBeenCalledWith('/finance/bank-transfers', { params: undefined });
  });

  it('loadBankTransferRequests returns empty array when data is falsy', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await loadBankTransferRequests();
    expect(result).toEqual([]);
  });

  it('verifyBankTransferRequest calls PATCH and returns "verified" status', async () => {
    mockPatch.mockResolvedValue({});
    const status = await verifyBankTransferRequest('bt1', 'verify', 'Looks good');
    expect(mockPatch).toHaveBeenCalledWith('/finance/bank-transfers/bt1/verify', {
      notes: 'Looks good',
    });
    expect(status).toBe('verified');
  });

  it('verifyBankTransferRequest returns "rejected" when action is reject', async () => {
    mockPatch.mockResolvedValue({});
    const status = await verifyBankTransferRequest('bt1', 'reject', 'Invalid proof');
    expect(mockPatch).toHaveBeenCalledWith('/finance/bank-transfers/bt1/reject', {
      notes: 'Invalid proof',
    });
    expect(status).toBe('rejected');
  });

  it('logBankTransferPaymentEvent calls POST /finance/payment-events with completed status', async () => {
    mockPost.mockResolvedValue({});
    await logBankTransferPaymentEvent(mockRequest, 'completed');
    expect(mockPost).toHaveBeenCalledWith(
      '/finance/payment-events',
      expect.objectContaining({
        payment_method: 'bank_transfer',
        amount: '5000.00',
        currency: 'KES',
        status: 'completed',
        transaction_id: 'REF-001',
      })
    );
  });

  // CreatePaymentEventDto.amount is @IsExactMoney: the backend rejects a JSON
  // number outright, so a number on this wire is a 400 in production.
  it('logBankTransferPaymentEvent never sends amount as a JSON number', async () => {
    mockPost.mockResolvedValue({});
    await logBankTransferPaymentEvent({ ...mockRequest, amount: 1234.5 }, 'completed');
    const body = mockPost.mock.calls[0][1] as { amount: unknown };
    expect(typeof body.amount).toBe('string');
    // Exactly the backend's @IsExactMoney grammar.
    expect(body.amount).toMatch(/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/);
    expect(body.amount).toBe('1234.50');
  });

  it('logBankTransferPaymentEvent refuses an amount it cannot represent exactly', async () => {
    mockPost.mockResolvedValue({});
    await expect(
      logBankTransferPaymentEvent({ ...mockRequest, amount: 0.1 + 0.2 }, 'completed')
    ).rejects.toThrow(/at most 2 decimal places/);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('logBankTransferPaymentEvent calls POST with failed status', async () => {
    mockPost.mockResolvedValue({});
    await logBankTransferPaymentEvent(mockRequest, 'failed');
    expect(mockPost).toHaveBeenCalledWith(
      '/finance/payment-events',
      expect.objectContaining({ status: 'failed' })
    );
  });
});
