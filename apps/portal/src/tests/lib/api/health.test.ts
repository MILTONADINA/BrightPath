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
  recordClinicVisit,
  updateClinicVisit,
  fetchClinicVisits,
  getStudentClinicHistory,
  getClinicStatistics,
  recordImmunization,
  fetchImmunizationRecords,
  getUpcomingVaccinations,
  fetchMedicalRecords,
  fetchMedicalRecordStatistics,
  fetchMedicalRecordByStudent,
  createMedicalRecord,
  updateMedicalRecord,
  deleteMedicalRecord,
} from '@/lib/api/health';

describe('api/health', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'cv1' } });
    mockPatch.mockResolvedValue({ data: { id: 'cv1' } });
    mockDelete.mockResolvedValue({ data: undefined });
  });

  describe('recordClinicVisit', () => {
    it('calls POST /clinic-visits', async () => {
      const input = { student_id: 's1', complaint: 'Headache' };
      await recordClinicVisit(input);
      expect(mockPost).toHaveBeenCalledWith('/clinic-visits', input);
    });

    it('returns the new clinic visit', async () => {
      mockPost.mockResolvedValue({ data: { id: 'cv2', complaint: 'Fever' } });
      const result = await recordClinicVisit({ student_id: 's1', complaint: 'Fever' });
      expect(result.id).toBe('cv2');
    });
  });

  describe('updateClinicVisit', () => {
    it('calls PATCH /clinic-visits/:id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'cv1' } });
      await updateClinicVisit('cv1', { diagnosis: 'Migraine' });
      expect(mockPatch).toHaveBeenCalledWith('/clinic-visits/cv1', { diagnosis: 'Migraine' });
    });
  });

  describe('fetchClinicVisits', () => {
    it('calls GET /clinic-visits with params', async () => {
      mockGet.mockResolvedValue({ data: { data: [], meta: { page: 1, limit: 100, total: 0 } } });
      await fetchClinicVisits({ studentId: 's1' });
      expect(mockGet).toHaveBeenCalledWith('/clinic-visits', {
        params: { studentId: 's1', page: 1, limit: 100 },
      });
    });

    it('follows metadata so visit 101 remains in the interval result', async () => {
      const first = Array.from({ length: 100 }, (_, index) => ({ id: `cv${index}` }));
      mockGet
        .mockResolvedValueOnce({ data: { data: first, meta: { page: 1, limit: 100, total: 101 } } })
        .mockResolvedValueOnce({ data: { data: [{ id: 'cv100' }], meta: { page: 2, limit: 100, total: 101 } } });

      const result = await fetchClinicVisits({ startDate: '2026-07-26', endDate: '2026-08-24' });
      expect(result).toHaveLength(101);
      expect(mockGet).toHaveBeenNthCalledWith(2, '/clinic-visits', {
        params: { startDate: '2026-07-26', endDate: '2026-08-24', page: 2, limit: 100 },
      });
    });

    it('returns array', async () => {
      mockGet.mockResolvedValue({ data: { data: [{ id: 'cv1' }], meta: { page: 1, limit: 100, total: 1 } } });
      const result = await fetchClinicVisits({});
      expect(result).toHaveLength(1);
    });
  });

  describe('getStudentClinicHistory', () => {
    it('calls GET /clinic-visits/student/:id', async () => {
      mockGet.mockResolvedValue({ data: { data: [], meta: { page: 1, limit: 100, total: 0 } } });
      await getStudentClinicHistory('s1');
      expect(mockGet).toHaveBeenCalledWith('/clinic-visits/student/s1', {
        params: { page: 1, limit: 100 },
      });
    });
  });

  describe('getClinicStatistics', () => {
    it('calls GET /clinic-visits/statistics', async () => {
      mockGet.mockResolvedValue({ data: { totalVisits: 5, byComplaint: {}, referrals: 1 } });
      const result = await getClinicStatistics('2026-01-01', '2026-03-31');
      expect(mockGet).toHaveBeenCalledWith('/clinic-visits/statistics', {
        params: { startDate: '2026-01-01', endDate: '2026-03-31' },
      });
      expect(result.totalVisits).toBe(5);
    });
  });

  describe('recordImmunization', () => {
    it('calls POST /immunizations', async () => {
      const input = { student_id: 's1', vaccine_name: 'Polio', administration_date: '2026-01-01' };
      await recordImmunization(input);
      expect(mockPost).toHaveBeenCalledWith('/immunizations', input);
    });
  });

  describe('fetchImmunizationRecords', () => {
    it('calls GET /immunizations/student/:id', async () => {
      await fetchImmunizationRecords('s1');
      expect(mockGet).toHaveBeenCalledWith('/immunizations/student/s1');
    });
  });

  describe('getUpcomingVaccinations', () => {
    it('calls GET /health/immunizations/upcoming with default days', async () => {
      await getUpcomingVaccinations();
      expect(mockGet).toHaveBeenCalledWith('/immunizations/upcoming', {
        params: { daysAhead: 30 },
      });
    });
  });

  describe('fetchMedicalRecords', () => {
    it('passes pagination and server search to GET /medical-records', async () => {
      mockGet.mockResolvedValue({ data: { items: [{ id: 'mr101' }], meta: { page: 3, limit: 50, total: 101, hasMore: false } } });
      const result = await fetchMedicalRecords('tenant-1', 3, 50, 'ADM-101');
      expect(mockGet).toHaveBeenCalledWith('/medical-records', {
        params: { page: 3, limit: 50, search: 'ADM-101' },
      });
      expect(result.items[0].id).toBe('mr101');
      expect(result.meta.total).toBe(101);
    });

    it('reads safety totals from the authoritative aggregate endpoint', async () => {
      mockGet.mockResolvedValue({ data: { totalRecords: 205, conditionsFlagged: 17, allergiesFlagged: 101 } });
      await expect(fetchMedicalRecordStatistics()).resolves.toEqual({
        totalRecords: 205, conditionsFlagged: 17, allergiesFlagged: 101,
      });
      expect(mockGet).toHaveBeenCalledWith('/medical-records/statistics');
    });
  });

  describe('fetchMedicalRecordByStudent', () => {
    it('calls GET /medical-records/student/:id', async () => {
      mockGet.mockResolvedValue({ data: null });
      await fetchMedicalRecordByStudent('s1');
      expect(mockGet).toHaveBeenCalledWith('/medical-records/student/s1');
    });
  });

  describe('createMedicalRecord', () => {
    it('calls POST /medical-records', async () => {
      const input = { blood_type: 'O+', allergies: ['peanuts'] };
      await createMedicalRecord(input);
      expect(mockPost).toHaveBeenCalledWith('/medical-records', input);
    });
  });

  describe('updateMedicalRecord', () => {
    it('calls PATCH /medical-records/student/:id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'mr1' } });
      await updateMedicalRecord('s1', { blood_type: 'A+' });
      expect(mockPatch).toHaveBeenCalledWith('/medical-records/student/s1', { blood_type: 'A+' });
    });
  });

  describe('deleteMedicalRecord', () => {
    it('calls DELETE /medical-records/student/:id', async () => {
      await deleteMedicalRecord('s1');
      expect(mockDelete).toHaveBeenCalledWith('/medical-records/student/s1');
    });
  });
});
