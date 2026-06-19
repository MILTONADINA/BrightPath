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
  fetchHodStats,
  fetchDepartmentStaff,
  fetchDepartmentCourses,
  fetchDepartmentDelegations,
  createDelegation,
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

  describe('createDelegation', () => {
    it('calls POST /hod/department/:id/delegations', async () => {
      const input = {
        departmentId: 'd1',
        delegateId: 'u1',
        delegationType: 'grading',
        permissions: ['verify_grades'],
        startDate: '2026-04-01',
      };
      await createDelegation(input);
      expect(mockPost).toHaveBeenCalledWith('/hod/department/d1/delegations', {
        delegate_id: 'u1',
        delegation_type: 'grading',
        permissions: ['verify_grades'],
        start_date: '2026-04-01',
        end_date: undefined,
        reason: undefined,
      });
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
        permission: 'view_reports',
        expiresAt: null,
        notes: null,
      });
      expect(mockPost).toHaveBeenCalledWith('/hod/department/d1/delegations', {
        delegate_id: 'u1',
        permission_scope: { permission: 'view_reports' },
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
    it('calls GET /hod/announcements', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchHODAnnouncements();
      expect(mockGet).toHaveBeenCalledWith('/hod/announcements');
    });
  });

  describe('createHODAnnouncement', () => {
    it('calls POST /hod/announcements with mapped fields', async () => {
      const input = { title: 'Notice', content: 'Content here', targetAudience: 'staff' };
      await createHODAnnouncement(input);
      expect(mockPost).toHaveBeenCalledWith('/hod/announcements', {
        title: 'Notice',
        content: 'Content here',
        target_audience: 'staff',
      });
    });
  });

  describe('fetchDepartmentMeanScores', () => {
    it('calls GET /hod/department/:id/analytics/mean-scores', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchDepartmentMeanScores('d1');
      expect(mockGet).toHaveBeenCalledWith('/hod/department/d1/analytics/mean-scores');
    });
  });
});
