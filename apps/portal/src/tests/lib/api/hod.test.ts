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
  fetchHodDepartment,
  fetchHodCapabilities,
  fetchHodStats,
  fetchDepartmentStaff,
  fetchDepartmentCourses,
  fetchDepartmentDelegations,
  createDelegationSimple,
  revokeDelegation,
  fetchDepartmentGrades,
  verifyGrades,
  fetchHODAnnouncements,
  createHODAnnouncement,
  fetchDepartmentMeanScores,
} from '@/lib/api/hod';

describe('api/hod', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: null });
    mockPost.mockResolvedValue({ data: { id: 'd1' } });
    mockPatch.mockResolvedValue({ data: { id: 'd1' } });
    mockDelete.mockResolvedValue({ data: undefined });
  });

  describe('fetchHodDepartment', () => {
    it('calls GET /hod/department', async () => {
      await fetchHodDepartment();
      expect(mockGet).toHaveBeenCalledWith('/hod/department');
    });

    it('returns null when no department', async () => {
      const result = await fetchHodDepartment();
      expect(result).toBeNull();
    });

    it('returns department when found', async () => {
      mockGet.mockResolvedValue({ data: { id: 'd1', name: 'Science' } });
      const result = await fetchHodDepartment();
      expect(result?.id).toBe('d1');
    });
  });

  describe('fetchHodCapabilities', () => {
    it('uses the server-authoritative capability endpoint', async () => {
      mockGet.mockResolvedValue({
        data: { verifyGrades: true, departmentIds: ['dept-MATH'] },
      });
      const result = await fetchHodCapabilities();
      expect(mockGet).toHaveBeenCalledWith('/hod/capabilities');
      expect(result.departmentIds).toEqual(['dept-MATH']);
    });
  });

  describe('fetchHodStats', () => {
    it('calls GET /hod/department/:id/stats', async () => {
      mockGet.mockResolvedValue({ data: { departmentName: 'Science', staffCount: 5, activeDelegations: 1, pendingGrades: 3 } });
      await fetchHodStats('d1');
      expect(mockGet).toHaveBeenCalledWith('/hod/department/d1/stats');
    });
  });

  describe('fetchDepartmentStaff', () => {
    it('calls GET /hod/department/:id/staff', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchDepartmentStaff('d1');
      expect(mockGet).toHaveBeenCalledWith('/hod/department/d1/staff');
    });
  });

  describe('fetchDepartmentCourses', () => {
    it('calls GET /hod/department/:id/subjects', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchDepartmentCourses('d1');
      expect(mockGet).toHaveBeenCalledWith('/hod/department/d1/subjects');
    });
  });

  describe('fetchDepartmentDelegations', () => {
    it('calls GET /hod/department/:id/delegations', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchDepartmentDelegations('d1');
      expect(mockGet).toHaveBeenCalledWith('/hod/department/d1/delegations');
    });
  });

  describe('createDelegationSimple', () => {
    it('maps to the CreateDelegationDto wire shape', async () => {
      await createDelegationSimple({
        departmentId: 'd1',
        delegateId: 'u1',
        permission: 'verify_grades',
        expiresAt: '2026-05-01',
        notes: 'On leave',
      });
      expect(mockPost).toHaveBeenCalledWith('/hod/department/d1/delegations', {
        delegate_id: 'u1',
        permission_scope: { permission: 'verify_grades' },
        end_date: '2026-05-01',
        reason: 'On leave',
      });
    });

    it('sends undefined for omitted optional fields', async () => {
      await createDelegationSimple({
        departmentId: 'd1',
        delegateId: 'u1',
        permission: 'verify_grades',
        expiresAt: null,
        notes: null,
      });
      expect(mockPost).toHaveBeenCalledWith('/hod/department/d1/delegations', {
        delegate_id: 'u1',
        permission_scope: { permission: 'verify_grades' },
        end_date: undefined,
        reason: undefined,
      });
    });
  });

  describe('revokeDelegation', () => {
    it('calls PATCH /hod/delegations/:id/revoke', async () => {
      await revokeDelegation('del1');
      expect(mockPatch).toHaveBeenCalledWith('/hod/delegations/del1/revoke');
    });
  });

  describe('fetchDepartmentGrades', () => {
    it('calls GET /hod/department/:id/grades/pending', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchDepartmentGrades('d1');
      expect(mockGet).toHaveBeenCalledWith('/hod/department/d1/grades/pending');
    });
  });

  describe('verifyGrades', () => {
    it('calls POST /hod/grades/verify with gradeIds', async () => {
      mockPost.mockResolvedValue({ data: { count: 3 } });
      const result = await verifyGrades(['g1', 'g2', 'g3']);
      expect(mockPost).toHaveBeenCalledWith('/hod/grades/verify', { gradeIds: ['g1', 'g2', 'g3'] });
      expect(result).toBe(3);
    });
  });

  describe('fetchHODAnnouncements', () => {
    it('resolves and includes the authoritative department id', async () => {
      mockGet
        .mockResolvedValueOnce({ data: { id: 'dept-MATH' } })
        .mockResolvedValueOnce({ data: [{ id: 'announcement-MATH' }] });
      await fetchHODAnnouncements();
      expect(mockGet).toHaveBeenNthCalledWith(1, '/hod/department');
      expect(mockGet).toHaveBeenNthCalledWith(
        2,
        '/hod/department/dept-MATH/announcements',
      );
    });

    it('returns an empty list when no department is assigned', async () => {
      mockGet.mockResolvedValue({ data: null });
      await expect(fetchHODAnnouncements()).resolves.toEqual([]);
      expect(mockGet).toHaveBeenCalledTimes(1);
    });
  });

  describe('createHODAnnouncement', () => {
    it('POSTs to the resolved department-scoped route', async () => {
      mockGet.mockResolvedValue({ data: { id: 'dept-MATH' } });
      const input = { title: 'Notice', content: 'Content here', targetAudience: 'staff' };
      await createHODAnnouncement(input);
      expect(mockPost).toHaveBeenCalledWith('/hod/department/dept-MATH/announcements', {
        title: 'Notice',
        content: 'Content here',
        target_audience: 'staff',
      });
    });
  });

  describe('fetchDepartmentMeanScores', () => {
    it('refuses unavailable means without requesting a speculative route or returning an empty cohort', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await expect(fetchDepartmentMeanScores('d1')).rejects.toThrow('Department mean scores are not available.');
      expect(mockGet).not.toHaveBeenCalled();
    });
  });
});
