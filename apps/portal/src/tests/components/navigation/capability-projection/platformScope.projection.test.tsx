/**
 * BP-GRANT-ISSUE-001 / BP-GRANT-REVOKE-001 operator scope: the platform
 * operator carries no tenant (its live grant is PLATFORM scope, feature-30
 * line 153). The context key must still name a context so GET /me/capabilities
 * is read and the operator's own list A pages are not refused for want of a
 * context. Signed out still fails closed and makes no request.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { backendApi } from '@/lib/backend-api';
import { __resetProjectionStoreForTests, purgeProjection } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { emittable } from '@/tests/support/capability-stand-in';

const auth = vi.hoisted(() => ({ profile: null as { id: string; tenant_id: string | null } | null }));

vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: auth.profile }) }));

const page = (ids: string[]) => ({
  release_state: 'ADMITTED',
  reason_code: 'admitted',
  surface: 'portal',
  items: [...emittable(ids)].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
  meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
});

describe('PLATFORM-scope capability projection context', () => {
  beforeEach(() => {
    __resetProjectionStoreForTests();
    purgeProjection();
    vi.mocked(backendApi.get).mockReset();
    auth.profile = null;
  });

  it('reads the projection of a tenant-less platform operator', async () => {
    auth.profile = { id: 'operator-1', tenant_id: null };
    vi.mocked(backendApi.get).mockResolvedValue({
      data: page(['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001']),
    } as never);
    const { result } = renderHook(() => useCapabilityProjection());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(backendApi.get).toHaveBeenCalledWith('/me/capabilities', expect.anything());
    if (result.current.status === 'ready') {
      expect([...result.current.admitted].sort()).toEqual(['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001']);
    }
  });

  it('fails closed with no context (signed out): nothing admitted, no request', () => {
    const { result } = renderHook(() => useCapabilityProjection());
    expect(result.current.status).toBe('unavailable');
    expect(backendApi.get).not.toHaveBeenCalled();
  });

  it('keys a tenant principal and a platform principal apart', async () => {
    auth.profile = { id: 'operator-1', tenant_id: null };
    vi.mocked(backendApi.get).mockResolvedValue({ data: page([]) } as never);
    const { result, rerender } = renderHook(() => useCapabilityProjection());
    await waitFor(() => expect(result.current.status).toBe('ready'));

    auth.profile = { id: 'operator-1', tenant_id: 'tenant-1' };
    rerender();
    await waitFor(() => expect(backendApi.get).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.status).toBe('ready'));
  });
});
