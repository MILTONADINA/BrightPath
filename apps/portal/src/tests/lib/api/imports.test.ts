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
vi.mock('@/integrations/supabase/client', () => ({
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
  createBulkInvitations,
} from '@/lib/api/imports';

describe('api/imports', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: {} });
    mockPost.mockResolvedValue({ data: { success: true } });
  });

  describe('getTenantIdForUser', () => {
    it('calls GET /users/:id/tenant', async () => {
      mockGet.mockResolvedValue({ data: { tenant_id: 't1' } });
      const result = await getTenantIdForUser('user1');
      expect(mockGet).toHaveBeenCalledWith('/users/user1/tenant');
      expect(result).toBe('t1');
    });

    it('returns null when tenant_id is missing', async () => {
      mockGet.mockResolvedValue({ data: {} });
      const result = await getTenantIdForUser('user1');
      expect(result).toBeNull();
    });
  });

  describe('acquireImportLock', () => {
    it('calls POST /admin/imports/lock/acquire', async () => {
      mockPost.mockResolvedValue({ data: { success: true } });
      const result = await acquireImportLock('t1', 'students', 'user1');
      expect(mockPost).toHaveBeenCalledWith('/admin/imports/lock/acquire', {
        tenantId: 't1',
        entityType: 'students',
        userId: 'user1',
      });
      expect(result.success).toBe(true);
    });
  });

  describe('releaseImportLock', () => {
    it('calls POST /admin/imports/lock/release', async () => {
      await releaseImportLock('t1', 'students', 'user1');
      expect(mockPost).toHaveBeenCalledWith('/admin/imports/lock/release', {
        tenantId: 't1',
        entityType: 'students',
        userId: 'user1',
      });
    });
  });

  describe('fetchImportDetails', () => {
    it('calls GET /admin/imports/:id', async () => {
      mockGet.mockResolvedValue({ data: { id: 'imp1', status: 'done' } });
      const result = await fetchImportDetails('imp1');
      expect(mockGet).toHaveBeenCalledWith('/admin/imports/imp1');
      expect(result).toEqual({ id: 'imp1', status: 'done' });
    });

    it('returns null on error', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      const result = await fetchImportDetails('bad-id');
      expect(result).toBeNull();
    });
  });

  describe('validateBulkUserImport', () => {
    it('calls POST /admin/imports/validate-bulk-users', async () => {
      mockPost.mockResolvedValue({
        data: {
          existingPrincipalCount: 0,
          pendingPrincipalCount: 0,
          existingProfileEmails: [],
          existingUsernames: [],
          existingInvitationEmails: [],
        },
      });
      const params = { emails: ['a@b.com'], usernames: ['userA'], schoolId: 'sch1' };
      const result = await validateBulkUserImport(params);
      expect(mockPost).toHaveBeenCalledWith('/admin/imports/validate-bulk-users', params);
      expect(result.existingPrincipalCount).toBe(0);
    });
  });

  describe('createBulkInvitations', () => {
    it('calls POST /admin/imports/bulk-invitations', async () => {
      const params = {
        users: [{ email: 'a@b.com', full_name: 'Alice', role: 'teacher', username: 'alice', temp_password: 'pass' }],
        tenantId: 't1',
        schoolId: 'sch1',
        invitedBy: 'admin1',
      };
      mockPost.mockResolvedValue({ data: { results: [{ success: true }] } });
      const result = await createBulkInvitations(params);
      expect(mockPost).toHaveBeenCalledWith('/admin/imports/bulk-invitations', params);
      expect(result.results[0].success).toBe(true);
    });
  });
});
