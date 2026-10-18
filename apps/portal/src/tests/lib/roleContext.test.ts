/**
 * Tests for lib/roleContext.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn(), info: vi.fn() },
}));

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
  getEffectiveRoles,
  getUserRoleContexts,
  createRoleContext,
  updateRoleContext,
  endRoleContext,
  deleteRoleContext,
  listTenantRoleContexts,
  type RoleContext,
} from '@/lib/roleContext';

const SAMPLE_ROLE: RoleContext = {
  id: 'rc-1',
  user_id: 'user-1',
  tenant_id: 'tenant-1',
  role: 'teacher',
  is_acting: false,
  effective_from: '2025-01-01T00:00:00Z',
  created_at: '2025-01-01T00:00:00Z',
  updated_at: '2025-01-01T00:00:00Z',
};

describe('getEffectiveRoles', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns roles from backend', async () => {
    mockGet.mockResolvedValue({ data: [SAMPLE_ROLE] });
    const roles = await getEffectiveRoles('user-1');
    expect(roles).toHaveLength(1);
    expect(roles[0].role).toBe('teacher');
    expect(mockGet).toHaveBeenCalledWith('/auth/roles/user-1/effective', expect.any(Object));
  });

  it('returns empty array when data is null', async () => {
    mockGet.mockResolvedValue({ data: null });
    const roles = await getEffectiveRoles('user-1');
    expect(roles).toEqual([]);
  });

  it('passes atTime as a query param', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await getEffectiveRoles('user-1', '2025-06-01T00:00:00Z');
    expect(mockGet).toHaveBeenCalledWith(
      '/auth/roles/user-1/effective',
      expect.objectContaining({ params: { atTime: '2025-06-01T00:00:00Z' } }),
    );
  });
});

describe('getUserRoleContexts', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns all role contexts for a user', async () => {
    mockGet.mockResolvedValue({ data: [SAMPLE_ROLE] });
    const contexts = await getUserRoleContexts('user-1');
    expect(contexts).toEqual([SAMPLE_ROLE]);
    expect(mockGet).toHaveBeenCalledWith('/auth/roles/user-1/contexts');
  });

  it('returns empty array when backend returns null', async () => {
    mockGet.mockResolvedValue({ data: null });
    expect(await getUserRoleContexts('user-1')).toEqual([]);
  });
});

describe('createRoleContext', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns success with roleContext on success', async () => {
    mockPost.mockResolvedValue({ data: SAMPLE_ROLE });
    const result = await createRoleContext({ user_id: 'user-1', role: 'teacher' });
    expect(result.success).toBe(true);
    expect(result.roleContext).toEqual(SAMPLE_ROLE);
  });

  it('returns failure with error message on exception', async () => {
    mockPost.mockRejectedValue(new Error('Server error'));
    const result = await createRoleContext({ user_id: 'user-1', role: 'teacher' });
    expect(result.success).toBe(false);
    expect(result.error).toContain('Server error');
  });
});

describe('updateRoleContext', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns success on successful patch', async () => {
    mockPatch.mockResolvedValue({});
    const result = await updateRoleContext('rc-1', { role: 'hod' });
    expect(result.success).toBe(true);
  });

  it('returns failure on exception', async () => {
    mockPatch.mockRejectedValue(new Error('Not found'));
    const result = await updateRoleContext('rc-1', { role: 'hod' });
    expect(result.success).toBe(false);
    expect(result.error).toContain('Not found');
  });
});

describe('endRoleContext', () => {
  beforeEach(() => vi.clearAllMocks());

  it('calls updateRoleContext with effective_to', async () => {
    mockPatch.mockResolvedValue({});
    const result = await endRoleContext('rc-1', '2025-12-31T00:00:00Z');
    expect(result.success).toBe(true);
    expect(mockPatch).toHaveBeenCalledWith(
      '/auth/roles/contexts/rc-1',
      expect.objectContaining({ effective_to: '2025-12-31T00:00:00Z' }),
    );
  });

  it('uses current time when no endDate provided', async () => {
    mockPatch.mockResolvedValue({});
    const before = new Date().toISOString();
    await endRoleContext('rc-1');
    const after = new Date().toISOString();
    const callArg = mockPatch.mock.calls[0][1];
    expect(callArg.effective_to >= before).toBe(true);
    expect(callArg.effective_to <= after).toBe(true);
  });
});

describe('deleteRoleContext', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns success on successful delete', async () => {
    mockDelete.mockResolvedValue({});
    const result = await deleteRoleContext('rc-1');
    expect(result.success).toBe(true);
    expect(mockDelete).toHaveBeenCalledWith('/auth/roles/contexts/rc-1');
  });

  it('returns failure on exception', async () => {
    mockDelete.mockRejectedValue(new Error('Forbidden'));
    const result = await deleteRoleContext('rc-1');
    expect(result.success).toBe(false);
    expect(result.error).toContain('Forbidden');
  });
});

describe('listTenantRoleContexts', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns list of role contexts', async () => {
    const page = { items: [SAMPLE_ROLE], hasMore: false, nextCursor: null };
    mockGet.mockResolvedValue({ data: page });
    const result = await listTenantRoleContexts();
    expect(result).toEqual(page);
    expect(mockGet).toHaveBeenCalledWith('/auth/roles/contexts', {
      params: { take: 50 },
    });
  });

  it('passes cursor and bounded page size explicitly', async () => {
    const page = { items: [], hasMore: false, nextCursor: null };
    mockGet.mockResolvedValue({ data: page });
    await expect(listTenantRoleContexts('row-50', 25)).resolves.toEqual(page);
    expect(mockGet).toHaveBeenCalledWith('/auth/roles/contexts', {
      params: { cursor: 'row-50', take: 25 },
    });
  });
});
