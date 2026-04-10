/**
 * Tests for lib/import/deduplication.ts
 *
 * Tests checkStaffDuplicate, checkStudentDuplicate, checkGuardianDuplicate,
 * batchCheckDuplicates, and the normalizePhone helper (via observable output).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---------- mocks ----------

const { mockPost } = vi.hoisted(() => ({ mockPost: vi.fn() }));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: mockPost,
    get: vi.fn(),
  },
}));

import {
  checkStaffDuplicate,
  checkStudentDuplicate,
  checkGuardianDuplicate,
  batchCheckDuplicates,
} from '@/lib/import/deduplication';

import type { DedupResult } from '@/lib/import/deduplication';

describe('lib/import/deduplication.ts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ===== checkStaffDuplicate =====
  describe('checkStaffDuplicate', () => {
    it('returns API result when call succeeds', async () => {
      const expected: DedupResult = { action: 'update', matchedId: 'staff-1', confidence: 'high' };
      mockPost.mockResolvedValue({ data: expected });

      const result = await checkStaffDuplicate('teacher@school.ac.ke', 'ext-123', 'tenant-1');
      expect(result).toEqual(expected);
    });

    it('normalizes email to lowercase before sending', async () => {
      mockPost.mockResolvedValue({ data: { action: 'create', confidence: 'high' } });

      await checkStaffDuplicate('TEACHER@SCHOOL.AC.KE', undefined, 'tenant-1');
      expect(mockPost).toHaveBeenCalledWith(
        '/import/dedup/staff',
        expect.objectContaining({ email: 'teacher@school.ac.ke' })
      );
    });

    it('returns create/high default when API returns null', async () => {
      mockPost.mockResolvedValue({ data: null });
      const result = await checkStaffDuplicate('a@b.com');
      expect(result).toEqual({ action: 'create', confidence: 'high' });
    });

    it('returns create/high default when API throws', async () => {
      mockPost.mockRejectedValue(new Error('network error'));
      const result = await checkStaffDuplicate('a@b.com');
      expect(result).toEqual({ action: 'create', confidence: 'high' });
    });

    it('passes externalSystemId and tenantId to API', async () => {
      mockPost.mockResolvedValue({ data: { action: 'create', confidence: 'high' } });
      await checkStaffDuplicate('test@test.com', 'EXT001', 'tenant-abc');
      expect(mockPost).toHaveBeenCalledWith('/import/dedup/staff', expect.objectContaining({
        externalSystemId: 'EXT001',
        tenantId: 'tenant-abc',
      }));
    });
  });

  // ===== checkStudentDuplicate =====
  describe('checkStudentDuplicate', () => {
    it('returns API result on success', async () => {
      const expected: DedupResult = { action: 'skip', matchedId: 'stu-99', matchReason: 'admission_number', confidence: 'high' };
      mockPost.mockResolvedValue({ data: expected });

      const result = await checkStudentDuplicate('ADM001', 'Alice Kamau', '2010-05-20', 'ext-1', 'tenant-1');
      expect(result).toEqual(expected);
    });

    it('trims full_name whitespace before sending', async () => {
      mockPost.mockResolvedValue({ data: { action: 'create', confidence: 'high' } });

      await checkStudentDuplicate('ADM002', '  Bob  ');
      expect(mockPost).toHaveBeenCalledWith('/import/dedup/student', expect.objectContaining({ fullName: 'Bob' }));
    });

    it('returns create/high default on API error', async () => {
      mockPost.mockRejectedValue(new Error('timeout'));
      const result = await checkStudentDuplicate('ADM003');
      expect(result).toEqual({ action: 'create', confidence: 'high' });
    });

    it('returns create/high default when data is null', async () => {
      mockPost.mockResolvedValue({ data: null });
      const result = await checkStudentDuplicate('ADM004');
      expect(result).toEqual({ action: 'create', confidence: 'high' });
    });

    it('sends admissionNumber, fullName, dateOfBirth, externalSystemId', async () => {
      mockPost.mockResolvedValue({ data: { action: 'create', confidence: 'high' } });
      await checkStudentDuplicate('ADM005', 'Carol', '2012-08-15', 'ext-456', 'tenant-2');
      expect(mockPost).toHaveBeenCalledWith('/import/dedup/student', expect.objectContaining({
        admissionNumber: 'ADM005',
        fullName: 'Carol',
        dateOfBirth: '2012-08-15',
        externalSystemId: 'ext-456',
        tenantId: 'tenant-2',
      }));
    });
  });

  // ===== checkGuardianDuplicate =====
  describe('checkGuardianDuplicate', () => {
    it('returns create/high immediately when tenantId is missing', async () => {
      const result = await checkGuardianDuplicate('guardian@email.com', '+254712345678');
      expect(result).toEqual({ action: 'create', confidence: 'high' });
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('returns API result when tenantId provided', async () => {
      const expected: DedupResult = { action: 'update', matchedId: 'guard-42', confidence: 'medium' };
      mockPost.mockResolvedValue({ data: expected });

      const result = await checkGuardianDuplicate('g@test.com', '+254712345678', 'tenant-3');
      expect(result).toEqual(expected);
    });

    it('normalizes email to lowercase', async () => {
      mockPost.mockResolvedValue({ data: { action: 'create', confidence: 'high' } });
      await checkGuardianDuplicate('GUARDIAN@TEST.COM', undefined, 'tenant-3');
      expect(mockPost).toHaveBeenCalledWith('/import/dedup/guardian', expect.objectContaining({
        email: 'guardian@test.com',
      }));
    });

    it('normalizes Kenyan phone number (07xx -> +254)', async () => {
      mockPost.mockResolvedValue({ data: { action: 'create', confidence: 'high' } });
      await checkGuardianDuplicate(undefined, '0712345678', 'tenant-3');
      expect(mockPost).toHaveBeenCalledWith('/import/dedup/guardian', expect.objectContaining({
        phone: '+254712345678',
      }));
    });

    it('normalizes phone starting with 254', async () => {
      mockPost.mockResolvedValue({ data: { action: 'create', confidence: 'high' } });
      await checkGuardianDuplicate(undefined, '254712345678', 'tenant-3');
      expect(mockPost).toHaveBeenCalledWith('/import/dedup/guardian', expect.objectContaining({
        phone: '+254712345678',
      }));
    });

    it('returns create/high default on API error', async () => {
      mockPost.mockRejectedValue(new Error('network'));
      const result = await checkGuardianDuplicate('g@g.com', undefined, 'tenant-3');
      expect(result).toEqual({ action: 'create', confidence: 'high' });
    });
  });

  // ===== batchCheckDuplicates =====
  describe('batchCheckDuplicates', () => {
    it('processes empty array and returns empty Map', async () => {
      const result = await batchCheckDuplicates('students', []);
      expect(result.size).toBe(0);
    });

    it('returns a Map with entry for each row (students)', async () => {
      mockPost.mockResolvedValue({ data: { action: 'create', confidence: 'high' } });
      const rows = [
        { admission_number: 'ADM001', full_name: 'Alice' },
        { admission_number: 'ADM002', full_name: 'Bob' },
      ];
      const result = await batchCheckDuplicates('students', rows);
      expect(result.size).toBe(2);
      expect(result.get(0)).toMatchObject({ action: 'create' });
      expect(result.get(1)).toMatchObject({ action: 'create' });
    });

    it('returns a Map with entry for each row (staff)', async () => {
      mockPost.mockResolvedValue({ data: { action: 'update', matchedId: 's-1', confidence: 'high' } });
      const rows = [{ email: 'staff@school.com', external_system_id: 'ext-1' }];
      const result = await batchCheckDuplicates('staff', rows);
      expect(result.size).toBe(1);
      expect(result.get(0)).toMatchObject({ action: 'update' });
    });

    it('uses index as Map key', async () => {
      mockPost.mockResolvedValue({ data: { action: 'create', confidence: 'high' } });
      const rows = [{ email: 'a@b.com' }, { email: 'c@d.com' }];
      const result = await batchCheckDuplicates('staff', rows);
      expect(result.has(0)).toBe(true);
      expect(result.has(1)).toBe(true);
    });
  });
});
