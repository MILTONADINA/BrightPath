/**
 * Tests for lib/api/system.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { fetchTableData, fetchNetworks } from '@/lib/api/system';

describe('api/system', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: { rows: [], total: 0 } });
  });

  // ---- fetchTableData ----

  it('fetchTableData calls GET /admin/tables/:table with page, pageSize, sort params', async () => {
    const response = { rows: [{ id: 'r1', name: 'Alice' }], total: 1 };
    mockGet.mockResolvedValue({ data: response });

    const result = await fetchTableData('students', 1, 20);
    expect(mockGet).toHaveBeenCalledWith('/admin/tables/students', {
      params: { page: 1, pageSize: 20, sort: 'created_at:desc' },
    });
    expect(result.rows).toHaveLength(1);
    expect(result.total).toBe(1);
  });

  it('fetchTableData with a different table name', async () => {
    mockGet.mockResolvedValue({ data: { rows: [{ id: 'u1' }, { id: 'u2' }], total: 2 } });
    const result = await fetchTableData('users', 2, 10);
    expect(mockGet).toHaveBeenCalledWith('/admin/tables/users', {
      params: { page: 2, pageSize: 10, sort: 'created_at:desc' },
    });
    expect(result.total).toBe(2);
  });

  it('fetchTableData returns default empty response when API returns null/undefined', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await fetchTableData('grades', 1, 25);
    expect(result).toEqual({ rows: [], total: 0 });
  });

  it('fetchTableData page 3 with pageSize 50', async () => {
    mockGet.mockResolvedValue({ data: { rows: [], total: 500 } });
    const result = await fetchTableData('attendance', 3, 50);
    expect(mockGet).toHaveBeenCalledWith('/admin/tables/attendance', {
      params: { page: 3, pageSize: 50, sort: 'created_at:desc' },
    });
    expect(result.total).toBe(500);
  });

  // ---- fetchNetworks ----

  it('fetchNetworks returns empty array without calling API (deprecated)', async () => {
    const result = await fetchNetworks();
    expect(mockGet).not.toHaveBeenCalled();
    expect(result).toEqual([]);
  });

  it('fetchNetworks always returns an empty array regardless of calls', async () => {
    const result1 = await fetchNetworks();
    const result2 = await fetchNetworks();
    expect(result1).toEqual([]);
    expect(result2).toEqual([]);
    expect(mockGet).not.toHaveBeenCalled();
  });
});
