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
    mockSessionStorage.getItem.mockImplementation(
      (key: string) => sessionStorageStore[key] ?? null,
    );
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
      // R46-05: StartImpersonationDto whitelists ONLY { targetUserId, reason }.
      // adminUserId (derived server-side) and metadata MUST NOT be sent or the
      // global forbidNonWhitelisted ValidationPipe 400s the call (feature dead).
      expect(mockPost).toHaveBeenCalledWith('/auth/impersonation/start', {
        targetUserId: 'user-target',
        reason: 'Support request',
      });
      const startBody = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(Object.keys(startBody).sort()).toEqual(['reason', 'targetUserId']);
      expect(startBody).not.toHaveProperty('adminUserId');
      expect(startBody).not.toHaveProperty('metadata');
      expect(result.session.id).toBe('session-1');
      expect(result.token).toBe('impersonation-token-xyz');
      expect(mockSessionStorage.setItem).toHaveBeenCalledWith('impersonation_token', 'impersonation-token-xyz');
      expect(mockSessionStorage.setItem).toHaveBeenCalledWith('impersonation_session_id', 'session-1');
      expect(mockSessionStorage.setItem).toHaveBeenCalledWith('original_user_id', 'admin-1');
    });

    it('does not send a non-whitelisted metadata key even when metadata is provided', async () => {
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
      // R46-05: metadata is NOT whitelisted by StartImpersonationDto; the body
      // must remain exactly { targetUserId, reason }.
      const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(Object.keys(body).sort()).toEqual(['reason', 'targetUserId']);
      expect(body).not.toHaveProperty('metadata');
    });

    it('throws when user is not authenticated', async () => {
      mockAuthGetUser.mockResolvedValue({ data: { user: null } as any, error: null });
      await expect(startImpersonation('user-target', 'reason')).rejects.toThrow('Not authenticated');
    });

    it('propagates a resolved auth error without starting a session', async () => {
      mockAuthGetUser.mockResolvedValue({
        data: { user: null } as any,
        error: new Error('auth unavailable') as any,
      });

      await expect(startImpersonation('user-target', 'reason')).rejects.toThrow(
        'auth unavailable',
      );
      expect(mockPost).not.toHaveBeenCalled();
      expect(mockSessionStorage.setItem).not.toHaveBeenCalled();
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
      // R46-05: EndImpersonationDto whitelists only an optional `notes`; the admin
      // is derived from the JWT. adminUserId is non-whitelisted -> must NOT be sent.
      expect(mockPost).toHaveBeenCalledWith('/auth/impersonation/session-1/end', {});
      const endBody = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(Object.keys(endBody)).toEqual([]);
      expect(endBody).not.toHaveProperty('adminUserId');
      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('impersonation_token');
      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('impersonation_session_id');
      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('original_user_id');
    });

    it('fails closed when user is not authenticated', async () => {
      mockAuthGetUser.mockResolvedValue({ data: { user: null } as any, error: null });
      await expect(endImpersonation('session-1')).rejects.toThrow('Not authenticated');
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('propagates a resolved auth error and preserves retryable impersonation state', async () => {
      sessionStorageStore['original_user_id'] = 'admin-1';
      sessionStorageStore['impersonation_token'] = 'token-1';
      sessionStorageStore['impersonation_session_id'] = 'session-1';
      mockAuthGetUser.mockResolvedValue({
        data: { user: { id: 'user-target' } } as any,
        error: new Error('auth unavailable') as any,
      });

      await expect(endImpersonation('session-1')).rejects.toThrow('auth unavailable');
      expect(mockPost).not.toHaveBeenCalled();
      expect(sessionStorageStore['impersonation_token']).toBe('token-1');
      expect(sessionStorageStore['impersonation_session_id']).toBe('session-1');
      expect(sessionStorageStore['original_user_id']).toBe('admin-1');
      expect(mockSessionStorage.removeItem).not.toHaveBeenCalled();
    });

    it('fails closed when local impersonation state is missing', async () => {
      mockAuthGetUser.mockResolvedValue({ data: { user: { id: 'u1' } } as any, error: null });
      mockSessionStorage.getItem.mockReturnValue(null);
      await expect(endImpersonation('session-1')).rejects.toThrow(
        'Impersonation session state is missing',
      );
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('keeps local state when the authoritative end transition fails', async () => {
      sessionStorageStore['original_user_id'] = 'admin-1';
      sessionStorageStore['impersonation_token'] = 'token-1';
      sessionStorageStore['impersonation_session_id'] = 'session-1';
      mockAuthGetUser.mockResolvedValue({
        data: { user: { id: 'user-target' } } as any,
        error: null,
      });
      mockPost.mockRejectedValue(new Error('backend unavailable'));

      await expect(endImpersonation('session-1')).rejects.toThrow('backend unavailable');
      expect(sessionStorageStore['impersonation_token']).toBe('token-1');
      expect(sessionStorageStore['impersonation_session_id']).toBe('session-1');
      expect(sessionStorageStore['original_user_id']).toBe('admin-1');
      expect(mockSessionStorage.removeItem).not.toHaveBeenCalled();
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
      // R46-05: LogImpersonationActionDto whitelists ONLY { action, details? }.
      // resource/resourceId/metadata are folded into the `details` string; the
      // non-whitelisted keys must NOT appear in the body.
      expect(mockPost).toHaveBeenCalledWith('/auth/impersonation/session-1/log-action', {
        action: 'UPDATE',
        details: 'student:stu-1 {"field":"name"}',
      });
      const logBody = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(Object.keys(logBody).sort()).toEqual(['action', 'details']);
      expect(logBody).not.toHaveProperty('resource');
      expect(logBody).not.toHaveProperty('resourceId');
      expect(logBody).not.toHaveProperty('metadata');
    });

    it('omits details when only an action is logged (no resource context)', async () => {
      mockSessionStorage.getItem.mockReturnValue('session-1');
      mockPost.mockResolvedValue({ data: {} });

      await logImpersonationAction('VIEW', '');
      const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(Object.keys(body)).toEqual(['action']);
      expect(body.action).toBe('VIEW');
    });

    it('builds details with resource only when no resourceId is supplied', async () => {
      mockSessionStorage.getItem.mockReturnValue('session-1');
      mockPost.mockResolvedValue({ data: {} });

      await logImpersonationAction('VIEW', 'grade');
      expect(mockPost).toHaveBeenCalledWith('/auth/impersonation/session-1/log-action', {
        action: 'VIEW',
        details: 'grade',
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
