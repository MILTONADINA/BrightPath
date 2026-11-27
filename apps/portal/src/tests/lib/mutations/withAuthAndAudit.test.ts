/**
 * Tests for src/lib/mutations/mutationHelpers.ts
 * (createWithAuthAndAudit, updateWithAuthAndAudit, deleteWithAuthAndAudit, getMutationContext)
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockUserId = vi.fn();
vi.mock('@/lib/api/authenticated-user', () => ({
  getAuthenticatedUserId: (...args: unknown[]) => mockUserId(...args),
}));

const supabaseAuth = vi.fn();
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: { auth: new Proxy({}, { get: () => supabaseAuth }) },
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn() },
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
  createWithAuthAndAudit,
  updateWithAuthAndAudit,
  deleteWithAuthAndAudit,
} from '@/lib/mutations/mutationHelpers';
import { backendApi } from '@/lib/api/backendApi';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

const mockGet = vi.mocked(backendApi.get);
const mockRequirePermission = vi.mocked(requirePermission);
const mockLogAuditEvent = vi.mocked(logAuditEvent);

const ctx = { userId: 'user-1', tenantId: 'tenant-1' };

beforeEach(() => {
  vi.clearAllMocks();
  mockRequirePermission.mockResolvedValue(undefined);
  mockLogAuditEvent.mockResolvedValue(undefined);
});

// ------------------------------------------------------------------ getMutationContext
describe('getMutationContext (mutationHelpers)', () => {
  it('returns userId, tenantId, profileId on success', async () => {
    mockUserId.mockResolvedValue('u1');
    mockGet.mockResolvedValue({ data: { tenant_id: 't1', id: 'p1' } });

    const result = await getMutationContext();
    expect(result).toEqual({ userId: 'u1', tenantId: 't1', profileId: 'p1' });
  });

  it('throws "Not authenticated" when no user', async () => {
    mockUserId.mockResolvedValue(null);
    await expect(getMutationContext()).rejects.toThrow('Not authenticated');
  });

  it('propagates an auth outage before fetching mutation context', async () => {
    const authError = new Error('auth unavailable');
    mockUserId.mockRejectedValue(authError);

    await expect(getMutationContext()).rejects.toBe(authError);
    expect(mockGet).not.toHaveBeenCalled();
    expect(supabaseAuth).not.toHaveBeenCalled();
  });
});

// ------------------------------------------------------------------ createWithAuthAndAudit
describe('createWithAuthAndAudit', () => {
  it('returns the result of createFn', async () => {
    const entity = { id: 'new-1', name: 'Alice' };
    const result = await createWithAuthAndAudit(ctx, 'create_student', 'student', () =>
      Promise.resolve(entity)
    );
    expect(result).toEqual(entity);
  });

  it('checks authorization via requirePermission', async () => {
    await createWithAuthAndAudit(ctx, 'create', 'student', () => Promise.resolve({}));
    expect(mockRequirePermission).toHaveBeenCalledWith('user-1', 'create', 'student');
  });

  it('logs audit event after creation', async () => {
    await createWithAuthAndAudit(ctx, 'create', 'student', () => Promise.resolve({ id: '42' }));
    expect(mockLogAuditEvent).toHaveBeenCalled();
  });

  it('uses entityIdExtractor when provided', async () => {
    await createWithAuthAndAudit(
      ctx,
      'create',
      'student',
      () => Promise.resolve({ id: 'extracted-id' }),
      { entityIdExtractor: (r: { id: string }) => r.id }
    );
    expect(mockLogAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ entity_id: 'extracted-id' })
    );
  });

  it('throws when requirePermission rejects', async () => {
    mockRequirePermission.mockRejectedValueOnce(new Error('No permission'));
    await expect(
      createWithAuthAndAudit(ctx, 'create', 'student', () => Promise.resolve({}))
    ).rejects.toThrow('No permission');
  });

  it('does not throw when audit logging fails', async () => {
    mockLogAuditEvent.mockRejectedValueOnce(new Error('audit db down'));
    await expect(
      createWithAuthAndAudit(ctx, 'create', 'student', () => Promise.resolve({}))
    ).resolves.toBeDefined();
  });
});

// ------------------------------------------------------------------ updateWithAuthAndAudit
describe('updateWithAuthAndAudit', () => {
  it('returns updated result', async () => {
    const updated = { id: 's1', name: 'Bob' };
    const result = await updateWithAuthAndAudit(ctx, 'update', 'student', 's1', () =>
      Promise.resolve(updated)
    );
    expect(result).toEqual(updated);
  });

  it('calls requirePermission with entity id', async () => {
    await updateWithAuthAndAudit(ctx, 'update', 'student', 's1', () => Promise.resolve({}));
    expect(mockRequirePermission).toHaveBeenCalledWith('user-1', 'update', 'student', 's1');
  });

  it('fetches old values when getOldValues is provided', async () => {
    const getOldValues = vi.fn().mockResolvedValue({ name: 'Alice' });
    await updateWithAuthAndAudit(ctx, 'update', 'student', 's1', () => Promise.resolve({}), {
      getOldValues,
    });
    expect(getOldValues).toHaveBeenCalled();
    expect(mockLogAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ old_values: { name: 'Alice' } })
    );
  });

  it('logs audit event with new values when result is an object', async () => {
    const newData = { id: 's1', grade: 'A' };
    await updateWithAuthAndAudit(ctx, 'update', 'grade', 's1', () => Promise.resolve(newData));
    expect(mockLogAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ new_values: newData })
    );
  });
});

// ------------------------------------------------------------------ deleteWithAuthAndAudit
describe('deleteWithAuthAndAudit', () => {
  it('resolves without throwing on success', async () => {
    await expect(
      deleteWithAuthAndAudit(ctx, 'delete', 'student', 's1', () => Promise.resolve())
    ).resolves.toBeUndefined();
  });

  it('calls requirePermission with delete action', async () => {
    await deleteWithAuthAndAudit(ctx, 'delete', 'student', 's1', () => Promise.resolve());
    expect(mockRequirePermission).toHaveBeenCalledWith('user-1', 'delete', 'student', 's1');
  });

  it('fetches entity data before deletion when getEntityForAudit provided', async () => {
    const getEntityForAudit = vi.fn().mockResolvedValue({ id: 's1', name: 'Alice' });
    await deleteWithAuthAndAudit(ctx, 'delete', 'student', 's1', () => Promise.resolve(), {
      getEntityForAudit,
    });
    expect(getEntityForAudit).toHaveBeenCalled();
  });

  it('logs the audit event', async () => {
    await deleteWithAuthAndAudit(ctx, 'delete', 'student', 's1', () => Promise.resolve());
    expect(mockLogAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'delete', entity_type: 'student', entity_id: 's1' })
    );
  });

  it('throws when permission check fails', async () => {
    mockRequirePermission.mockRejectedValueOnce(new Error('Not allowed'));
    await expect(
      deleteWithAuthAndAudit(ctx, 'delete', 'student', 's1', () => Promise.resolve())
    ).rejects.toThrow('Not allowed');
  });
});
