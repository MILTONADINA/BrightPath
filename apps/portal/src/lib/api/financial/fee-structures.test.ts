import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../backend-api-client', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}));

import { backendApi } from '../backend-api-client';
import { createFeeStructure, fetchFeeStructures, updateFeeStructure } from './invoices';
import type {
  RawFeeStructureListWireRow,
  RawFeeStructureWireRow,
} from './fee-structure-row-mapper';

const rawRow: RawFeeStructureWireRow = {
  id: 'fee-1',
  tenant_id: 'tenant-1',
  organization_id: null,
  academic_year_id: 'year-1',
  name: 'Tuition',
  category: 'tuition',
  amount: '1000.00',
  billing_frequency: 'per_term',
  grade_level_id: null,
  is_mandatory: true,
  is_active: true,
  created_at: '2026-07-26T08:00:00.000Z',
  updated_at: '2026-07-26T08:00:00.000Z',
  fee_type: null,
  deleted_at: null,
};

describe('fee structure Decimal response mapping', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('normalizes list amounts before totals are calculated', async () => {
    const listRow: RawFeeStructureListWireRow = {
      ...rawRow,
      grade_levels: null,
    };
    vi.mocked(backendApi.get).mockResolvedValueOnce({
      data: {
        data: [listRow],
        meta: { hasMore: false, nextCursor: null, total: 1, limit: 100 },
      },
    } as never);

    const result = await fetchFeeStructures();

    expect(result[0].amount).toBe('1000.00');
  });

  it('exhausts every authoritative page before returning selector options', async () => {
    const first = Array.from({ length: 100 }, (_, index) => ({
      ...rawRow,
      id: `fee-${index}`,
      grade_levels: null,
    }));
    vi.mocked(backendApi.get)
      .mockResolvedValueOnce({
        data: {
          data: first,
          meta: { hasMore: true, nextCursor: 'cursor-101', total: 101, limit: 100 },
        },
      } as never)
      .mockResolvedValueOnce({
        data: {
          data: [{ ...rawRow, id: 'fee-tagged-101', grade_levels: null }],
          meta: { hasMore: false, nextCursor: null, total: 101, limit: 100 },
        },
      } as never);

    const result = await fetchFeeStructures('year-1');

    expect(result).toHaveLength(101);
    expect(result[result.length - 1]?.id).toBe('fee-tagged-101');
    expect(vi.mocked(backendApi.get)).toHaveBeenNthCalledWith(2, '/finance/fee-structures', {
      params: {
        academic_year_id: 'year-1',
        grade_level_id: undefined,
        limit: 100,
        after: 'cursor-101',
      },
    });
  });

  it('fails closed when the server omits completeness metadata', async () => {
    vi.mocked(backendApi.get).mockResolvedValueOnce({ data: [] } as never);
    await expect(fetchFeeStructures()).rejects.toThrow(
      'omitted authoritative completeness metadata'
    );
  });

  it('normalizes the created row amount', async () => {
    vi.mocked(backendApi.post).mockResolvedValueOnce({ data: rawRow } as never);

    const result = await createFeeStructure({
      academic_year_id: 'year-1',
      name: 'Tuition',
      category: 'tuition',
      amount: '1000.00',
      billing_frequency: 'per_term',
    });

    expect(result.amount).toBe('1000.00');
  });

  it('normalizes the updated row amount', async () => {
    vi.mocked(backendApi.patch).mockResolvedValueOnce({ data: rawRow } as never);

    const result = await updateFeeStructure('fee-1', { amount: '1000.00' });

    expect(result.amount).toBe('1000.00');
  });
});
