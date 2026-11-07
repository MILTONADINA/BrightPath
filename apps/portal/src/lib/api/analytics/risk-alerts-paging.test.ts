import { beforeEach, describe, expect, it, vi } from 'vitest';
import { backendApi } from '../backendApi';
import { RowMaterializationLimitError } from '../pagination';
import { fetchRiskAlerts } from './risk-and-advanced';

vi.mock('../backendApi', () => ({ backendApi: { get: vi.fn() } }));

const mockGet = vi.mocked(backendApi.get);

const alert = (id: string) => ({
  id,
  student_id: 's1',
  alert_type: 'attendance',
  severity: 'high',
  description: '',
  status: 'new',
  created_at: '2026-01-01T00:00:00.000Z',
});

describe('fetchRiskAlerts keyset paging', () => {
  beforeEach(() => mockGet.mockReset());

  it('follows nextCursor until the backend reports no more pages', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: [alert('a1')],
          meta: { limit: 1, hasMore: true, nextCursor: 'c1' },
        },
      } as never)
      .mockResolvedValueOnce({
        data: {
          data: [alert('a2')],
          meta: { limit: 1, hasMore: false, nextCursor: null },
        },
      } as never);

    const result = await fetchRiskAlerts({ status: 'new', severity: 'high' });

    expect(result.map((a) => a.id)).toEqual(['a1', 'a2']);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/analytics/risk/alerts', {
      params: { status: 'new', severity: 'high' },
    });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/analytics/risk/alerts', {
      params: { status: 'new', severity: 'high', after: 'c1' },
    });
  });

  it('sends a single status to the backend and narrows several statuses locally', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        data: [
          { ...alert('a1'), status: 'new' },
          { ...alert('a2'), status: 'resolved' },
          { ...alert('a3'), status: 'acknowledged' },
        ],
        meta: { limit: 3, hasMore: false, nextCursor: null },
      },
    } as never);

    const result = await fetchRiskAlerts({ status: ['new', 'acknowledged'], severity: 'high' });

    expect(result.map((a) => a.id)).toEqual(['a1', 'a3']);
    expect(mockGet).toHaveBeenCalledWith('/analytics/risk/alerts', { params: { severity: 'high' } });
  });

  it('fails instead of looping when the cursor does not advance', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [alert('a1')],
        meta: { limit: 1, hasMore: true, nextCursor: 'same' },
      },
    } as never);

    await expect(fetchRiskAlerts()).rejects.toThrow(/did not advance/);
  });

  it('throws instead of materialising past the row ceiling (INV-TRUTH-006)', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        data: [alert('a1'), alert('a2')],
        meta: { limit: 2, hasMore: true, nextCursor: 'c1' },
      },
    } as never);

    await expect(fetchRiskAlerts(undefined, { maxRows: 1 })).rejects.toBeInstanceOf(
      RowMaterializationLimitError,
    );
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it('applies the ceiling to a legacy unpaged array too', async () => {
    mockGet.mockResolvedValueOnce({ data: [alert('a1'), alert('a2')] } as never);

    await expect(fetchRiskAlerts(undefined, { maxRows: 1 })).rejects.toBeInstanceOf(
      RowMaterializationLimitError,
    );
  });
});
