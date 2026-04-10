/**
 * Tests for src/lib/mutations/withAuthAndAudit.ts
 * (the file that exports checkAuth, logMutation, getEntityForAudit, getMutationContext)
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { getUser: vi.fn() },
  },
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import {
  getMutationContext,
  checkAuth,
  logMutation,
  getEntityForAudit,
} from '@/lib/mutations/withAuthAndAudit';
import { supabase } from '@/integrations/supabase/client';
import { backendApi } from '@/lib/api/backendApi';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

const mockGetUser = vi.mocked(supabase.auth.getUser);
const mockGet = vi.mocked(backendApi.get);
const mockRequirePermission = vi.mocked(requirePermission);
const mockLogAuditEvent = vi.mocked(logAuditEvent);

beforeEach(() => {
  vi.clearAllMocks();
});

// ------------------------------------------------------------------ getMutationContext
describe('getMutationContext', () => {
  it('returns context when user is authenticated and profile exists', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1' } },
      error: null,
    } as any);
    mockGet.mockResolvedValue({ data: { tenant_id: 'tenant-1', id: 'profile-1' } });

    const ctx = await getMutationContext();
    expect(ctx.userId).toBe('user-1');
    expect(ctx.tenantId).toBe('tenant-1');
    expect(ctx.profileId).toBe('profile-1');
  });

  it('throws when user is not authenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null } as any);
    await expect(getMutationContext()).rejects.toThrow('Not authenticated');
  });

  it('throws when profile has no tenant_id', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1' } },
      error: null,
    } as any);
    mockGet.mockResolvedValue({ data: { id: 'profile-1' } }); // missing tenant_id
    await expect(getMutationContext()).rejects.toThrow(/profile/i);
  });
});

// ------------------------------------------------------------------ checkAuth
describe('checkAuth', () => {
  it('delegates to requirePermission', async () => {
    await checkAuth('user-1', 'create', 'students');
    expect(mockRequirePermission).toHaveBeenCalledWith('user-1', 'create', 'students', undefined);
  });

  it('passes entityId when provided', async () => {
    await checkAuth('user-1', 'update', 'students', 'student-42');
    expect(mockRequirePermission).toHaveBeenCalledWith('user-1', 'update', 'students', 'student-42');
  });

  it('throws when permission is denied', async () => {
    mockRequirePermission.mockRejectedValueOnce(new Error('Forbidden'));
    await expect(checkAuth('user-1', 'delete', 'students')).rejects.toThrow('Forbidden');
  });
});

// ------------------------------------------------------------------ logMutation
describe('logMutation', () => {
  const ctx = { userId: 'u1', tenantId: 't1' };

  it('calls logAuditEvent with correct fields', async () => {
    await logMutation('create', 'student', ctx, { entityId: 's1', description: 'Created student' });
    expect(mockLogAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'create',
        entity_type: 'student',
        entity_id: 's1',
        user_id: 'u1',
        tenant_id: 't1',
      })
    );
  });

  it('uses default description when none provided', async () => {
    await logMutation('update', 'grade', ctx);
    expect(mockLogAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ description: 'update grade' })
    );
  });

  it('does not throw when logAuditEvent rejects', async () => {
    mockLogAuditEvent.mockRejectedValueOnce(new Error('DB error'));
    await expect(logMutation('delete', 'student', ctx)).resolves.toBeUndefined();
  });

  it('passes old and new values when provided', async () => {
    const old = { name: 'Alice' };
    const newV = { name: 'Bob' };
    await logMutation('update', 'student', ctx, { oldValues: old, newValues: newV });
    expect(mockLogAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ old_values: old, new_values: newV })
    );
  });
});

// ------------------------------------------------------------------ getEntityForAudit
describe('getEntityForAudit', () => {
  it('returns entity data on success', async () => {
    mockGet.mockResolvedValue({ data: { id: 's1', name: 'Alice' } });
    const result = await getEntityForAudit('students', 's1', 't1');
    expect(result).toEqual({ id: 's1', name: 'Alice' });
  });

  it('returns null on error (non-throwing)', async () => {
    mockGet.mockRejectedValue(new Error('Not found'));
    const result = await getEntityForAudit('students', 's1', 't1');
    expect(result).toBeNull();
  });

  it('passes table and id in the URL', async () => {
    mockGet.mockResolvedValue({ data: null });
    await getEntityForAudit('grades', 'g1', 't1');
    expect(mockGet).toHaveBeenCalledWith(
      expect.stringContaining('grades/g1'),
      expect.anything()
    );
  });
});
