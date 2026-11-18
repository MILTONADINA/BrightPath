import { beforeEach, describe, expect, it, vi } from 'vitest';
import { backendApi } from '../backendApi';
import { RowMaterializationLimitError } from '../pagination';
import { fetchRiskAlerts } from './risk-and-advanced';

vi.mock('../backendApi', () => ({ backendApi: { get: vi.fn() } }));

const mockGet = vi.mocked(backendApi.get);

const alert = (id: string) => ({
  alertId: id,
  studentId: 's1',
  state: 'SUGGESTED',
  reasonCodes: ['LOW_ATTENDANCE_SIGNAL'],
  limits: 'A prompt for human review, not a finding.',
  reviewRequired: true,
  createdAt: '2026-01-01T00:00:00.000Z',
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

    const result = await fetchRiskAlerts({ state: 'SUGGESTED' });

    expect(result.map((a) => a.alertId)).toEqual(['a1', 'a2']);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/analytics/risk/alerts', {
      params: { state: 'SUGGESTED' },
    });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/analytics/risk/alerts', {
      params: { state: 'SUGGESTED', after: 'c1' },
    });
  });

  it('sends a single state to the backend and narrows several states locally', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        data: [
          { ...alert('a1'), state: 'SUGGESTED' },
          { ...alert('a2'), state: 'DISMISSED' },
          { ...alert('a3'), state: 'UNDER_REVIEW' },
        ],
        meta: { limit: 3, hasMore: false, nextCursor: null },
      },
    } as never);

    const result = await fetchRiskAlerts({ state: ['SUGGESTED', 'UNDER_REVIEW'] });

    expect(result.map((a) => a.alertId)).toEqual(['a1', 'a3']);
    expect(mockGet).toHaveBeenCalledWith('/analytics/risk/alerts', { params: {} });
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
