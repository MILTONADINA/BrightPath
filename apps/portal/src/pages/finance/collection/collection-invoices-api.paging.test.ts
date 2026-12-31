import { beforeEach, describe, expect, it, vi } from 'vitest';

const http = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));

import { listLearnerOutstandingInvoices } from './collection-invoices-api';

const page = (id: string, nextCursor: string | null) => ({
  data: {
    data: [{ id }],
    meta: { total: 2, limit: 100, hasMore: nextCursor !== null, nextCursor },
    pagination: 'LIVE_KEYSET',
  },
});

describe('learner outstanding invoices (keyset pages of at most 100)', () => {
  beforeEach(() => {
    http.get.mockReset();
  });

  it('reads every page and returns all the rows', async () => {
    http.get.mockResolvedValueOnce(page('i1', 'c1')).mockResolvedValueOnce(page('i2', null));
    await expect(listLearnerOutstandingInvoices('st')).resolves.toEqual([{ id: 'i1' }, { id: 'i2' }]);
    expect(http.get).toHaveBeenNthCalledWith(2, '/finance/students/st/invoices/unpaid', {
      params: { limit: 100, after: 'c1' },
    });
  });

  it('a failed second page is an error, never a shortened list', async () => {
    http.get.mockResolvedValueOnce(page('i1', 'c1')).mockRejectedValueOnce(new Error('down'));
    await expect(listLearnerOutstandingInvoices('st')).rejects.toThrow('down');
  });
});
