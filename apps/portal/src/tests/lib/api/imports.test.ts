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
  acquireImportLock,
  releaseImportLock,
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

  // NOTE: The backend implements no /admin/imports/* routes, so these helpers
  // throw (or return null) instead of firing guaranteed-404 requests.

  describe('acquireImportLock', () => {
    it('throws without making a network call', async () => {
      await expect(acquireImportLock('t1', 'students', 'user1')).rejects.toThrow('not available');
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  describe('releaseImportLock', () => {
    it('throws without making a network call', async () => {
      await expect(releaseImportLock('t1', 'students', 'user1')).rejects.toThrow('not available');
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  describe('fetchImportDetails', () => {
    it('throws an explicit unavailable error without making a network call', async () => {
      await expect(fetchImportDetails('imp1')).rejects.toThrow('not available');
      expect(mockGet).not.toHaveBeenCalled();
    });
  });

  describe('validateBulkUserImport', () => {
    it('throws without making a network call', async () => {
      const params = { emails: ['a@b.com'], usernames: ['userA'], schoolId: 'sch1' };
      await expect(validateBulkUserImport(params)).rejects.toThrow('not available');
      expect(mockPost).not.toHaveBeenCalled();
    });
  });
});
