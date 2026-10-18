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
  fetchGuardians,
  fetchGuardianById,
  fetchGuardiansByStudent,
  createGuardian,
  updateGuardian,
  deleteGuardian,
  linkGuardianToStudent,
  unlinkGuardianFromStudent,
  fetchParentStudentLinks,
  deleteParentStudentLink,
} from '@/lib/api/guardians';

describe('api/guardians', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'g1' } });
    mockPatch.mockResolvedValue({ data: { id: 'g1' } });
    mockDelete.mockResolvedValue({ data: undefined });
  });

  describe('fetchGuardians', () => {
    it('calls GET /guardians', async () => {
      await fetchGuardians();
      expect(mockGet).toHaveBeenCalledWith('/guardians', {
        params: { organizationId: undefined, limit: 100, after: undefined },
      });
    });

    it('passes organizationId param', async () => {
      await fetchGuardians('org1');
      expect(mockGet).toHaveBeenCalledWith('/guardians', {
        params: { organizationId: 'org1', limit: 100, after: undefined },
      });
    });

    it('returns data array', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'g1', first_name: 'Jane' }] });
      const result = await fetchGuardians();
      expect(result).toHaveLength(1);
      expect(result[0].first_name).toBe('Jane');
    });
  });

  describe('fetchGuardianById', () => {
    it('calls GET /guardians/:id', async () => {
      mockGet.mockResolvedValue({ data: { id: 'g1' } });
      await fetchGuardianById('g1');
      expect(mockGet).toHaveBeenCalledWith('/guardians/g1');
    });
  });

  describe('fetchGuardiansByStudent', () => {
    it('calls GET /guardians/student/:studentId', async () => {
      await fetchGuardiansByStudent('s1');
      expect(mockGet).toHaveBeenCalledWith('/guardians/student/s1');
    });
  });

  describe('createGuardian', () => {
    it('calls POST /guardians with input', async () => {
      const input = { first_name: 'Jane', last_name: 'Doe', phone_primary: '0700000000' };
      await createGuardian(input);
      expect(mockPost).toHaveBeenCalledWith('/guardians', input);
    });

    it('returns created guardian', async () => {
      mockPost.mockResolvedValue({ data: { id: 'g2', first_name: 'Jane' } });
      const result = await createGuardian({ first_name: 'Jane', last_name: 'Doe', phone_primary: '0700000000' });
      expect(result.id).toBe('g2');
    });
  });

  describe('updateGuardian', () => {
    it('calls PATCH /guardians/:id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'g1', first_name: 'Updated' } });
      await updateGuardian('g1', { first_name: 'Updated' });
      expect(mockPatch).toHaveBeenCalledWith('/guardians/g1', { first_name: 'Updated' });
    });
  });

  describe('deleteGuardian', () => {
    it('calls DELETE /guardians/:id', async () => {
      await deleteGuardian('g1');
      expect(mockDelete).toHaveBeenCalledWith('/guardians/g1');
    });
  });

  describe('linkGuardianToStudent', () => {
    it('calls POST /guardians/link', async () => {
      const input = { student_id: 's1', guardian_id: 'g1', relationship: 'mother' as const };
      mockPost.mockResolvedValue({ data: { id: 'link1', ...input } });
      await linkGuardianToStudent(input);
      expect(mockPost).toHaveBeenCalledWith('/guardians/link', input);
    });
  });

  describe('unlinkGuardianFromStudent', () => {
    it('calls DELETE /guardians/link/:studentId/:guardianId', async () => {
      await unlinkGuardianFromStudent('s1', 'g1');
      expect(mockDelete).toHaveBeenCalledWith('/guardians/link/s1/g1');
    });
  });

  describe('fetchParentStudentLinks', () => {
    it('calls GET /guardians/:parentId/students', async () => {
      await fetchParentStudentLinks('p1');
      expect(mockGet).toHaveBeenCalledWith('/guardians/p1/students');
    });
  });

  describe('deleteParentStudentLink', () => {
    it('calls DELETE /guardians/link/:id', async () => {
      await deleteParentStudentLink('link1');
      expect(mockDelete).toHaveBeenCalledWith('/guardians/link/link1');
    });
  });
});
