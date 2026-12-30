import { act, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UnsavedInputGuardProvider } from '@/components/unsaved-input/UnsavedInputGuardProvider';
import { useSessionEnd } from '@/contexts/use-session-end';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { useLogoutAllDevices } from '@/hooks/useSessionManagement';
import { toast } from 'sonner';

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  endSession: vi.fn(),
  audit: vi.fn(),
}));

// Only the principal and teardown effect are doubles; signOut's decision and
// the dirty-screen registry use the production hooks and provider together.
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-1' },
    profile: { tenant_id: 'tenant-1' },
    signOut: useSessionEnd(mocks.endSession).signOut,
  }),
}));
vi.mock('@/lib/backend-api', () => ({ backendApi: { post: mocks.post } }));
vi.mock('@/lib/api/sessions', () => ({
  getAuthSession: vi.fn().mockResolvedValue({ id: 'current-session' }),
}));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: mocks.audit }));
vi.mock('sonner', () => ({
  toast: { warning: vi.fn(), success: vi.fn(), error: vi.fn() },
}));

function Wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient();
  return (
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <UnsavedInputGuardProvider>{children}</UnsavedInputGuardProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

function useDirtyLogout() {
  useUnsavedInputGuard(true);
  return useLogoutAllDevices();
}

describe('terminate-all with a real unsaved-input/session-end boundary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.post.mockReset().mockResolvedValue({});
    mocks.endSession.mockReset().mockResolvedValue(undefined);
    mocks.audit.mockReset().mockResolvedValue(undefined);
  });

  it.each([false, true])(
    'forces local teardown after revocation without a discard decision (audit failure: %s)',
    async (auditFails) => {
      if (auditFails) mocks.audit.mockRejectedValueOnce(new Error('audit unavailable'));
      const { result } = renderHook(useDirtyLogout, { wrapper: Wrapper });
      let completion: Promise<unknown> = Promise.resolve();
      act(() => {
        completion = result.current.mutateAsync({ keepCurrent: false }).catch((error) => error);
      });

      await waitFor(() => expect(mocks.endSession).toHaveBeenCalledTimes(1));
      await act(async () => {
        await completion;
      });
      expect(mocks.post).toHaveBeenCalledWith('/security/sessions/me/terminate-all');
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining('was not saved'));
      expect(result.current.isPending).toBe(false);
    }
  );

  it('keeps the current dirty screen when only other sessions are revoked', async () => {
    const { result } = renderHook(useDirtyLogout, { wrapper: Wrapper });
    await act(async () => {
      await result.current.mutateAsync({ keepCurrent: true });
    });
    expect(mocks.post).toHaveBeenCalledWith('/security/sessions/me/terminate-others', {
      currentSessionId: 'current-session',
    });
    expect(mocks.endSession).not.toHaveBeenCalled();
    expect(toast.warning).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('does not tear down locally when revocation fails', async () => {
    mocks.post.mockRejectedValueOnce(new Error('revocation unavailable'));
    const { result } = renderHook(useDirtyLogout, { wrapper: Wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ keepCurrent: false })).rejects.toThrow(
        'revocation unavailable'
      );
    });
    expect(mocks.endSession).not.toHaveBeenCalled();
    expect(toast.warning).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
