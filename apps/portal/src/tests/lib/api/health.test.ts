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
    it('calls POST /health/clinic-visits', async () => {
      const input = { student_id: 's1', complaint: 'Headache' };
      await recordClinicVisit(input);
      expect(mockPost).toHaveBeenCalledWith('/health/clinic-visits', input);
    });

    it('returns the new clinic visit', async () => {
      mockPost.mockResolvedValue({ data: { id: 'cv2', complaint: 'Fever' } });
      const result = await recordClinicVisit({ student_id: 's1', complaint: 'Fever' });
      expect(result.id).toBe('cv2');
    });
  });

  describe('updateClinicVisit', () => {
    it('calls PATCH /health/clinic-visits/:id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'cv1' } });
      await updateClinicVisit('cv1', { diagnosis: 'Migraine' });
      expect(mockPatch).toHaveBeenCalledWith('/health/clinic-visits/cv1', { diagnosis: 'Migraine' });
    });
  });

  describe('fetchClinicVisits', () => {
    it('calls GET /health/clinic-visits with params', async () => {
      await fetchClinicVisits({ studentId: 's1' });
      expect(mockGet).toHaveBeenCalledWith('/health/clinic-visits', { params: { studentId: 's1' } });
    });

    it('returns array', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'cv1' }] });
      const result = await fetchClinicVisits({});
      expect(result).toHaveLength(1);
    });
  });

  describe('getStudentClinicHistory', () => {
    it('calls GET /health/students/:id/clinic-history', async () => {
      await getStudentClinicHistory('s1');
      expect(mockGet).toHaveBeenCalledWith('/health/students/s1/clinic-history');
    });
  });

  describe('getClinicStatistics', () => {
    it('calls GET /health/clinic-visits/statistics', async () => {
      mockGet.mockResolvedValue({ data: { totalVisits: 5, byComplaint: {}, referrals: 1 } });
      const result = await getClinicStatistics('2026-01-01', '2026-03-31');
      expect(mockGet).toHaveBeenCalledWith('/health/clinic-visits/statistics', {
        params: { startDate: '2026-01-01', endDate: '2026-03-31' },
      });
      expect(result.totalVisits).toBe(5);
    });
  });

  describe('recordImmunization', () => {
    it('calls POST /health/immunizations', async () => {
      const input = { student_id: 's1', vaccine_name: 'Polio', administration_date: '2026-01-01' };
      await recordImmunization(input);
      expect(mockPost).toHaveBeenCalledWith('/health/immunizations', input);
    });
  });

  describe('fetchImmunizationRecords', () => {
    it('calls GET /health/students/:id/immunizations', async () => {
      await fetchImmunizationRecords('s1');
      expect(mockGet).toHaveBeenCalledWith('/health/students/s1/immunizations');
    });
  });

  describe('getUpcomingVaccinations', () => {
    it('calls GET /health/immunizations/upcoming with default days', async () => {
      await getUpcomingVaccinations();
      expect(mockGet).toHaveBeenCalledWith('/health/immunizations/upcoming', {
        params: { daysAhead: 30 },
      });
    });
  });

  describe('fetchMedicalRecords', () => {
    it('calls GET /health/medical-records', async () => {
      await fetchMedicalRecords();
      expect(mockGet).toHaveBeenCalledWith('/health/medical-records');
    });
  });

  describe('fetchMedicalRecordByStudent', () => {
    it('calls GET /health/students/:id/medical-record', async () => {
      mockGet.mockResolvedValue({ data: null });
      await fetchMedicalRecordByStudent('s1');
      expect(mockGet).toHaveBeenCalledWith('/health/students/s1/medical-record');
    });
  });

  describe('createMedicalRecord', () => {
    it('calls POST /health/medical-records', async () => {
      const input = { blood_type: 'O+', allergies: ['peanuts'] };
      await createMedicalRecord(input);
      expect(mockPost).toHaveBeenCalledWith('/health/medical-records', input);
    });
  });

  describe('updateMedicalRecord', () => {
    it('calls PATCH /health/students/:id/medical-record', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'mr1' } });
      await updateMedicalRecord('s1', { blood_type: 'A+' });
      expect(mockPatch).toHaveBeenCalledWith('/health/students/s1/medical-record', { blood_type: 'A+' });
    });
  });

  describe('deleteMedicalRecord', () => {
    it('calls DELETE /health/students/:id/medical-record', async () => {
      await deleteMedicalRecord('s1');
      expect(mockDelete).toHaveBeenCalledWith('/health/students/s1/medical-record');
    });
  });
});
