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
  fetchMatronStats,
  fetchDormitories,
  fetchWelfareRecords,
  updateWelfareStatus,
  createWelfareRecord,
  fetchBoardingStudents,
} from '@/lib/api/matron';

describe('api/matron', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'wr1' } });
    mockPatch.mockResolvedValue({ data: { id: 'wr1', status: 'in_progress' } });
  });

  describe('fetchMatronStats', () => {
    it('calls GET /boarding/stats', async () => {
      mockGet.mockResolvedValue({
        data: { totalDormitories: 4, totalAllocations: 120, pendingExeats: 3 },
      });
      await fetchMatronStats();
      expect(mockGet).toHaveBeenCalledWith('/boarding/stats');
    });

    it('maps boarding stats to matron stats format', async () => {
      mockGet.mockResolvedValue({
        data: { totalDormitories: 4, totalAllocations: 120, pendingExeats: 3 },
      });
      const result = await fetchMatronStats();
      expect(result.dormitories).toBe(4);
      expect(result.students).toBe(120);
      expect(result.welfareIssues).toBe(3);
      expect(result.incidents).toBe(0);
    });

    it('defaults to 0 for missing fields', async () => {
      mockGet.mockResolvedValue({ data: {} });
      const result = await fetchMatronStats();
      expect(result.dormitories).toBe(0);
      expect(result.students).toBe(0);
      expect(result.welfareIssues).toBe(0);
    });
  });

  describe('fetchDormitories', () => {
    it('calls GET /boarding/dormitories', async () => {
      await fetchDormitories();
      expect(mockGet).toHaveBeenCalledWith('/boarding/dormitories');
    });

    it('returns dormitory array', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'dorm1', name: 'Block A', capacity: 50 }] });
      const result = await fetchDormitories();
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Block A');
    });
  });

  describe('fetchWelfareRecords', () => {
    it('calls GET /boarding/exeats with default limit', async () => {
      await fetchWelfareRecords();
      expect(mockGet).toHaveBeenCalledWith('/boarding/exeats', { params: { limit: 20 } });
    });

    it('passes custom limit', async () => {
      await fetchWelfareRecords(5);
      expect(mockGet).toHaveBeenCalledWith('/boarding/exeats', { params: { limit: 5 } });
    });

    it('returns records array', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'wr1', type: 'illness', status: 'open' }] });
      const result = await fetchWelfareRecords();
      expect(result).toHaveLength(1);
    });
  });

  describe('updateWelfareStatus', () => {
    it('calls PATCH /boarding/exeats/:id for in_progress status', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'wr1' } });
      await updateWelfareStatus('wr1', 'in_progress');
      expect(mockPatch).toHaveBeenCalledWith('/boarding/exeats/wr1', expect.objectContaining({
        status: 'in_progress',
      }));
    });

    it('maps resolved status to returned for the backend', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'wr1' } });
      await updateWelfareStatus('wr1', 'resolved');
      expect(mockPatch).toHaveBeenCalledWith('/boarding/exeats/wr1', expect.objectContaining({
        status: 'returned',
      }));
    });
  });

  describe('createWelfareRecord', () => {
    it('calls POST /boarding/exeats with mapped fields', async () => {
      const input = { studentId: 's1', type: 'illness', description: 'Fever', priority: 'high' };
      mockPost.mockResolvedValue({ data: { id: 'wr2' } });
      await createWelfareRecord(input);
      expect(mockPost).toHaveBeenCalledWith('/boarding/exeats', expect.objectContaining({
        student_id: 's1',
        reason: 'Fever',
        destination: 'illness',
      }));
    });
  });

  describe('fetchBoardingStudents', () => {
    it('calls GET /boarding/allocations with default limit', async () => {
      await fetchBoardingStudents();
      expect(mockGet).toHaveBeenCalledWith('/boarding/allocations', {
        params: { search: undefined, limit: 20 },
      });
    });

    it('passes search term and custom limit', async () => {
      await fetchBoardingStudents('Alice', 10);
      expect(mockGet).toHaveBeenCalledWith('/boarding/allocations', {
        params: { search: 'Alice', limit: 10 },
      });
    });
  });
});
