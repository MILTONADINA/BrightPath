import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import { fetchInvoiceRows } from '@/lib/api/financial/invoice-list-pages';

describe('fetchInvoiceRows', () => {
  beforeEach(() => mockGet.mockReset());

  it('unwraps the paginated envelope for an explicit one-page limit', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'invoice-1', total_amount: '1200.00', amount_paid: '200.00' }],
        meta: { hasMore: true, nextCursor: 'invoice-1' },
      },
    });

    const rows = await fetchInvoiceRows({ limit: 100 });

    expect(rows.map((row) => row.id)).toEqual(['invoice-1']);
    expect(mockGet).toHaveBeenCalledWith('/finance/invoices', {
      params: { limit: 100 },
    });
  });

  it('walks every envelope page when the caller requests a complete list', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: [{ id: 'invoice-1' }],
          meta: { hasMore: true, nextCursor: 'invoice-1' },
        },
      })
      .mockResolvedValueOnce({
        data: { data: [{ id: 'invoice-2' }], meta: { hasMore: false } },
      });

    const rows = await fetchInvoiceRows();

    expect(rows.map((row) => row.id)).toEqual(['invoice-1', 'invoice-2']);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/finance/invoices', {
      params: { limit: 100, after: 'invoice-1' },
    });
  });
});
