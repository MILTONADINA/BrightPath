/**
 * Tests for impersonation.ts
 *
 * Mocks supabase auth and backendApi, tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getUser: vi.fn(),
    },
  },
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    error: vi.fn(),
    warn: vi.fn(),
  },
}));

import { supabase } from '@/integrations/supabase/client';
import { backendApi } from '@/lib/api/backendApi';
import {
  startImpersonation,
  endImpersonation,
  isImpersonating,
  getImpersonationSessionId,
  logImpersonationAction,
} from '@/lib/auth/impersonation';

const mockAuthGetUser = vi.mocked(supabase.auth.getUser);
const mockPost = vi.mocked(backendApi.post);

// Mock sessionStorage
const sessionStorageStore: Record<string, string> = {};
const mockSessionStorage = {
  getItem: vi.fn((key: string) => sessionStorageStore[key] ?? null),
  setItem: vi.fn((key: string, value: string) => { sessionStorageStore[key] = value; }),
  removeItem: vi.fn((key: string) => { delete sessionStorageStore[key]; }),
};

Object.defineProperty(window, 'sessionStorage', {
  value: mockSessionStorage,
  writable: true,
});

describe('Impersonation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Clear mock store
    Object.keys(sessionStorageStore).forEach(k => delete sessionStorageStore[k]);
  });

  // ============================================================================
  // startImpersonation
  // ============================================================================

  describe('startImpersonation', () => {
    it('starts an impersonation session successfully', async () => {
      const adminUser = { id: 'admin-1', email: 'admin@example.com' };
      const session = {
        id: 'session-1',
        admin_user_id: 'admin-1',
        target_user_id: 'user-target',
        target_tenant_id: 'tenant-1',
        reason: 'Support request',
        started_at: '',
        expires_at: '',
        ended_at: null,
      };
      mockAuthGetUser.mockResolvedValue({ data: { user: adminUser } as any, error: null });
      mockPost.mockResolvedValue({ data: { session, token: 'impersonation-token-xyz' } });

      const result = await startImpersonation('user-target', 'Support request');
      expect(mockPost).toHaveBeenCalledWith('/auth/impersonation/start', {
        adminUserId: 'admin-1',
        targetUserId: 'user-target',
        reason: 'Support request',
        metadata: undefined,
      });
      expect(result.session.id).toBe('session-1');
      expect(result.token).toBe('impersonation-token-xyz');
      expect(mockSessionStorage.setItem).toHaveBeenCalledWith('impersonation_token', 'impersonation-token-xyz');
      expect(mockSessionStorage.setItem).toHaveBeenCalledWith('impersonation_session_id', 'session-1');
      expect(mockSessionStorage.setItem).toHaveBeenCalledWith('original_user_id', 'admin-1');
    });

    it('includes metadata when provided', async () => {
      const adminUser = { id: 'admin-1', email: 'admin@example.com' };
      const session = {
        id: 'session-2',
        admin_user_id: 'admin-1',
        target_user_id: 'user-2',
        target_tenant_id: 'tenant-1',
        reason: 'Bug investigation',
        started_at: '',
        expires_at: '',
        ended_at: null,
      };
      mockAuthGetUser.mockResolvedValue({ data: { user: adminUser } as any, error: null });
      mockPost.mockResolvedValue({ data: { session, token: 'tok-2' } });

      const metadata = { ticket: 'SUPP-123' };
      await startImpersonation('user-2', 'Bug investigation', metadata);
      expect(mockPost).toHaveBeenCalledWith('/auth/impersonation/start', expect.objectContaining({
        metadata: { ticket: 'SUPP-123' },
      }));
    });

    it('throws when user is not authenticated', async () => {
      mockAuthGetUser.mockResolvedValue({ data: { user: null } as any, error: null });
      await expect(startImpersonation('user-target', 'reason')).rejects.toThrow('Not authenticated');
    });
  });

  // ============================================================================
  // endImpersonation
  // ============================================================================

  describe('endImpersonation', () => {
    it('ends an impersonation session and clears storage', async () => {
      sessionStorageStore['original_user_id'] = 'admin-1';
      mockSessionStorage.getItem.mockImplementation((key: string) => sessionStorageStore[key] ?? null);
      mockAuthGetUser.mockResolvedValue({ data: { user: { id: 'user-target' } } as any, error: null });
      mockPost.mockResolvedValue({ data: {} });

      await endImpersonation('session-1');
      expect(mockPost).toHaveBeenCalledWith('/auth/impersonation/session-1/end', {
        adminUserId: 'admin-1',
      });
      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('impersonation_token');
      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('impersonation_session_id');
      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('original_user_id');
    });

    it('does nothing when user is not authenticated', async () => {
      mockAuthGetUser.mockResolvedValue({ data: { user: null } as any, error: null });
      await endImpersonation('session-1');
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('does nothing when no original_user_id in storage', async () => {
      mockAuthGetUser.mockResolvedValue({ data: { user: { id: 'u1' } } as any, error: null });
      mockSessionStorage.getItem.mockReturnValue(null);
      await endImpersonation('session-1');
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // isImpersonating / getImpersonationSessionId
  // ============================================================================

  describe('isImpersonating', () => {
    it('returns true when impersonation_token exists', () => {
      mockSessionStorage.getItem.mockReturnValue('some-token');
      expect(isImpersonating()).toBe(true);
    });

    it('returns false when no token in storage', () => {
      mockSessionStorage.getItem.mockReturnValue(null);
      expect(isImpersonating()).toBe(false);
    });
  });

  describe('getImpersonationSessionId', () => {
    it('returns the session ID from storage', () => {
      mockSessionStorage.getItem.mockReturnValue('session-abc');
      expect(getImpersonationSessionId()).toBe('session-abc');
    });

    it('returns null when not impersonating', () => {
      mockSessionStorage.getItem.mockReturnValue(null);
      expect(getImpersonationSessionId()).toBeNull();
    });
  });

  // ============================================================================
  // logImpersonationAction
  // ============================================================================

  describe('logImpersonationAction', () => {
    it('logs an action during active impersonation session', async () => {
      mockSessionStorage.getItem.mockReturnValue('session-1');
      mockPost.mockResolvedValue({ data: {} });

      await logImpersonationAction('UPDATE', 'student', 'stu-1', { field: 'name' });
      expect(mockPost).toHaveBeenCalledWith('/auth/impersonation/session-1/log-action', {
        action: 'UPDATE',
        resource: 'student',
        resourceId: 'stu-1',
        metadata: { field: 'name' },
      });
    });

    it('does nothing when no active impersonation session', async () => {
      mockSessionStorage.getItem.mockReturnValue(null);
      await logImpersonationAction('VIEW', 'grade');
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('handles API errors gracefully', async () => {
      mockSessionStorage.getItem.mockReturnValue('session-1');
      mockPost.mockRejectedValue(new Error('Server error'));
      // Should not throw
      await expect(logImpersonationAction('DELETE', 'report')).resolves.toBeUndefined();
    });
  });
});
