import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

import {
  loadBankTransferRequests,
  verifyBankTransferRequest,
  type BankTransferPage,
  type BankTransferRequest,
} from '@/lib/api/bank-transfer';

const request: BankTransferRequest = {
  id: '11111111-1111-4111-8111-111111111111',
  reference_number: 'REF-001',
  amount: '5000.00',
  currency: 'KES',
  status: 'pending',
  created_at: '2026-01-01T00:00:00Z',
  invoice_number: 'INV-001',
  submitted_notes: 'payer note',
  destination_account: {
    bank_name: 'KCB',
    account_name: 'School Ltd',
    account_number: '0987654321',
  },
};

const page = (overrides: Partial<BankTransferPage> = {}): BankTransferPage => ({
  data: [request],
  meta: { has_more: false, next_cursor: null },
  ...overrides,
});

describe('api/bank-transfer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: page() });
    mockPatch.mockResolvedValue({ data: { status: 'completed' } });
  });

  it('loads the canonical review page with a bounded default', async () => {
    const result = await loadBankTransferRequests();
    expect(mockGet).toHaveBeenCalledWith('/finance/bank-transfers', {
      params: { limit: 50 },
    });
    expect(result.data[0]).toEqual(
      expect.objectContaining({
        reference_number: 'REF-001',
        amount: '5000.00',
        invoice_number: 'INV-001',
      })
    );
  });

  it('forwards status, server search, and the stable next cursor', async () => {
    await loadBankTransferRequests({
      status: 'pending',
      search: '  INV-001 ',
      cursor: request.id,
      limit: 1000,
    });
    expect(mockGet).toHaveBeenCalledWith('/finance/bank-transfers', {
      params: {
        status: 'pending',
        search: 'INV-001',
        cursor: request.id,
        limit: 100,
      },
    });
  });

  it('omits the all-status filter without dropping pagination metadata', async () => {
    mockGet.mockResolvedValue({
      data: page({ meta: { has_more: true, next_cursor: request.id } }),
    });
    const result = await loadBankTransferRequests({ status: 'all' });
    expect(mockGet).toHaveBeenCalledWith('/finance/bank-transfers', {
      params: { limit: 50 },
    });
    expect(result.meta).toEqual({ has_more: true, next_cursor: request.id });
  });

  it('fails closed on a legacy bare array instead of claiming a complete queue', async () => {
    mockGet.mockResolvedValue({ data: [request] });
    await expect(loadBankTransferRequests()).rejects.toThrow('invalid page');
  });

  it('uses one backend command for approval and trusts only its persisted status', async () => {
    const status = await verifyBankTransferRequest(request.id, 'verify', 'Matched statement');
    expect(mockPatch).toHaveBeenCalledWith(`/finance/bank-transfers/${request.id}/verify`, {
      notes: 'Matched statement',
    });
    expect(mockPost).not.toHaveBeenCalled();
    expect(status).toBe('completed');
  });

  it('returns failed for a rejected canonical payment', async () => {
    mockPatch.mockResolvedValue({ data: { status: 'failed' } });
    await expect(
      verifyBankTransferRequest(request.id, 'reject', 'No matching credit')
    ).resolves.toBe('failed');
  });

  it('rejects a fabricated or missing review result', async () => {
    mockPatch.mockResolvedValue({ data: {} });
    await expect(verifyBankTransferRequest(request.id, 'verify', '')).rejects.toThrow(
      'invalid status'
    );
  });
});
