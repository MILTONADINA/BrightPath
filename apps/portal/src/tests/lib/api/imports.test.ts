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

// Mock supabase client used by imports.ts for auth
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user1' } }, error: null }),
    },
  },
}));

import {
  getTenantIdForUser,
  getBulkImportOrganizations,
  validateBulkImport,
  createBulkImportJob,
  getBulkImportJob,
  getBulkImportJobErrors,
  cancelBulkImportJob,
  retryBulkImportJob,
  fetchImportDetails,
  validateBulkUserImport,
} from '@/lib/api/imports';

describe('api/imports', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: {} });
    mockPost.mockResolvedValue({ data: { success: true } });
  });

  describe('getTenantIdForUser', () => {
    it('derives tenant from GET /users/me/profile', async () => {
      mockGet.mockResolvedValue({ data: { tenant_id: 't1' } });
      const result = await getTenantIdForUser('user1');
      expect(mockGet).toHaveBeenCalledWith('/users/me/profile');
      expect(result).toBe('t1');
    });

    it('returns null when tenant_id is missing', async () => {
      mockGet.mockResolvedValue({ data: {} });
      const result = await getTenantIdForUser('user1');
      expect(result).toBeNull();
    });
  });

  describe('durable bulk imports', () => {
    const request = {
      entityType: 'students' as const,
      rows: [{ full_name: 'Amina Yusuf' }],
      organizationId: 'org-1',
    };

    it('uses only canonical NestJS routes', async () => {
      await getBulkImportOrganizations();
      await validateBulkImport(request);
      await createBulkImportJob({ ...request, idempotencyKey: '12345678' });
      await getBulkImportJob('job-1');
      await getBulkImportJobErrors('job-1', 2, 100);
      await cancelBulkImportJob('job-1');
      await retryBulkImportJob('job-1');

      expect(mockGet).toHaveBeenCalledWith('/import/bulk/organizations');
      expect(mockPost).toHaveBeenCalledWith('/import/bulk/validate', request);
      expect(mockPost).toHaveBeenCalledWith('/import/bulk/jobs', {
        ...request,
        idempotencyKey: '12345678',
      });
      expect(mockGet).toHaveBeenCalledWith('/import/bulk/jobs/job-1');
      expect(mockGet).toHaveBeenCalledWith(
        '/import/bulk/jobs/job-1/errors?page=2&limit=100',
      );
      expect(mockPost).toHaveBeenCalledWith('/import/bulk/jobs/job-1/cancel');
      expect(mockPost).toHaveBeenCalledWith('/import/bulk/jobs/job-1/retry');
    });
  });

  describe('fetchImportDetails', () => {
    it('maps the canonical durable job into the admin details contract', async () => {
      mockGet.mockResolvedValue({ data: {
        id: 'imp1', entityType: 'staff', fileName: 'staff.csv', status: 'completed',
        totalRows: 2, processedRows: 2, failedRows: 0, createdRows: 2,
        errors: [], errorsTotal: 0, errorsTruncated: false,
        canCancel: false, canRetry: false, createdAt: '2026-09-04T00:00:00.000Z',
        completedAt: '2026-09-04T00:01:00.000Z',
      } });
      const result = await fetchImportDetails('imp1');
      expect(mockGet).toHaveBeenCalledWith('/import/bulk/jobs/imp1');
      expect(result).toMatchObject({ file_name: 'staff.csv', total_records: 2 });
    });
  });

  describe('validateBulkUserImport', () => {
    it('throws without making a network call', async () => {
      const params = { emails: ['a@b.com'], usernames: ['userA'], schoolId: 'sch1' };
      await expect(validateBulkUserImport(params)).rejects.toThrow('durable bulk-import');
      expect(mockPost).not.toHaveBeenCalled();
    });
  });
});
