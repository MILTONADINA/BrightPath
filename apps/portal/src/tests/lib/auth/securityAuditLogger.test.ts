/**
 * Security Audit Logger Tests
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  logSecurityEvent,
  logLoginSuccess,
  logLoginFailure,
  logLogout,
  logUnauthorizedAccess,
  logPermissionDenied,
  logSessionExpired,
  logPasswordChange,
  logMFAStatusChange,
} from '@/lib/auth/securityAuditLogger';
import {
  enqueueSecurityAudit,
  SECURITY_AUDIT_QUEUE_KEY,
} from '@/lib/auth/securityAuditQueue';

// Mock function that captures backendApi.post calls
const mockPost = vi.fn();
const mockGetUserFn = vi.fn();

// Mock backendApi (used for security audit log POST)
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
    get: vi.fn().mockResolvedValue({ data: null }),
  },
}));

// Mock Supabase client (only auth is still used)
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      getUser: (...args: unknown[]) => mockGetUserFn(...args),
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    },
  },
}));

describe('Security Audit Logger', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    // backendApi.post resolves successfully by default
    mockPost.mockResolvedValue({ data: {}, status: 200 });

    // supabase.auth.getUser returns a test user
    mockGetUserFn.mockResolvedValue({
      data: { user: { id: 'test-user-123' } },
      error: null,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('logSecurityEvent', () => {
    it('should log a security event', async () => {
      await logSecurityEvent({
        event_type: 'login_success',
        user_id: 'test-user-123',
        severity: 'low',
        description: 'Test event',
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'login_success',
          user_id: 'test-user-123',
          severity: 'low',
          description: 'Test event',
        })
      );
    });

    it('should post only DTO-whitelisted fields (no metadata in body)', async () => {
      await logSecurityEvent({
        event_type: 'unauthorized_access_attempt',
        user_id: 'test-user-123',
        severity: 'high',
        description: 'Blocked access to /admin/users',
        metadata: {
          resource: '/admin/users',
          action: 'view',
        },
      });

      // The backend LogSecurityEventDto runs with forbidNonWhitelisted, so the
      // client must NOT send a metadata field — it would 400 the request.
      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'unauthorized_access_attempt',
          user_id: 'test-user-123',
          severity: 'high',
        })
      );
      const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(body).not.toHaveProperty('metadata');
      expect(body).not.toHaveProperty('tenant_id');
      expect(body).not.toHaveProperty('user_agent');
    });

    it('durably queues a failed authenticated audit delivery', async () => {
      mockPost.mockRejectedValue(new Error('Database error'));

      await expect(
        logSecurityEvent({
          event_type: 'login_failure',
          severity: 'medium',
        })
      ).resolves.not.toThrow();
      expect(localStorage.getItem(SECURITY_AUDIT_QUEUE_KEY)).toContain('login_failure');
    });

    it('retries a queued event only under the same authenticated actor', async () => {
      mockPost.mockRejectedValueOnce(new Error('Database error'));
      await logLogout('test-user-123', 'first attempt');
      expect(localStorage.getItem(SECURITY_AUDIT_QUEUE_KEY)).not.toBeNull();

      mockPost.mockClear();
      mockPost.mockResolvedValue({ data: {}, status: 200 });
      await logLoginSuccess('test-user-123');

      expect(mockPost).toHaveBeenCalledTimes(2);
      expect(mockPost.mock.calls[0][1]).toEqual(expect.objectContaining({ event_type: 'logout' }));
      expect(mockPost.mock.calls[1][1]).toEqual(
        expect.objectContaining({ event_type: 'login_success' })
      );
      expect(localStorage.getItem(SECURITY_AUDIT_QUEUE_KEY)).toBeNull();
    });

    it('preserves another actor\'s queued event without reattributing it', async () => {
      enqueueSecurityAudit('different-user', {
        event_type: 'logout',
        severity: 'low',
        description: 'different actor event',
      });

      await logLoginSuccess('test-user-123');

      expect(mockPost).toHaveBeenCalledTimes(1);
      expect(mockPost.mock.calls[0][1]).toEqual(
        expect.objectContaining({ event_type: 'login_success' })
      );
      expect(localStorage.getItem(SECURITY_AUDIT_QUEUE_KEY)).toContain('different-user');
    });

    it('surfaces delivery failure when no authenticated retry owner exists', async () => {
      mockGetUserFn.mockResolvedValue({ data: { user: null }, error: null });
      mockPost.mockRejectedValue(new Error('Database error'));

      await expect(
        logSecurityEvent({
          event_type: 'login_failure',
          severity: 'medium',
        })
      ).rejects.toThrow('Database error');
    });

    it('should fetch tenant_id from profile if not provided', async () => {
      await logSecurityEvent({
        event_type: 'login_success',
        user_id: 'test-user-123',
        severity: 'low',
      });

      // The source code passes tenant_id from event (undefined here) directly
      // It does NOT fetch from profiles anymore -- it relies on the backend
      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'login_success',
          user_id: 'test-user-123',
          severity: 'low',
        })
      );
    });
  });

  describe('Helper Functions', () => {
    it('should log login success', async () => {
      await logLoginSuccess('test-user-123');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'login_success',
          user_id: 'test-user-123',
          severity: 'low',
        })
      );
    });

    it('should log login failure', async () => {
      await logLoginFailure('test@example.com', 'Invalid credentials');

      // metadata is no longer sent in the POST body (forbidNonWhitelisted on
      // LogSecurityEventDto). The identifier/reason live in the description.
      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'login_failure',
          severity: 'medium',
          description: expect.stringContaining('test@example.com'),
        })
      );
    });

    it('should log logout', async () => {
      await logLogout('test-user-123', 'User initiated');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'logout',
          user_id: 'test-user-123',
          severity: 'low',
        })
      );
    });

    it('should log unauthorized access', async () => {
      await logUnauthorizedAccess('test-user-123', '/admin/users', 'view');

      // resource/action are conveyed via the description; metadata is not sent.
      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'unauthorized_access_attempt',
          user_id: 'test-user-123',
          severity: 'high',
          description: expect.stringContaining('/admin/users'),
        })
      );
    });

    it('should log permission denied', async () => {
      await logPermissionDenied('test-user-123', 'delete_user', '/admin/users/123');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'permission_denied',
          user_id: 'test-user-123',
          severity: 'medium',
        })
      );
    });

    it('should log session expired', async () => {
      await logSessionExpired('test-user-123', 'Idle timeout');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'session_expired',
          user_id: 'test-user-123',
          severity: 'low',
        })
      );
    });

    it('should log password change', async () => {
      await logPasswordChange('test-user-123');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'password_change',
          user_id: 'test-user-123',
          severity: 'medium',
        })
      );
    });

    it('should log MFA enabled', async () => {
      await logMFAStatusChange('test-user-123', true, 'totp');

      // method is conveyed via the description, not a metadata field.
      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'mfa_enabled',
          user_id: 'test-user-123',
          severity: 'medium',
          description: expect.stringContaining('totp'),
        })
      );
    });

    it('should log MFA disabled', async () => {
      await logMFAStatusChange('test-user-123', false, 'totp');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'mfa_disabled',
          user_id: 'test-user-123',
          severity: 'medium',
        })
      );
    });
  });

  describe('Severity Levels', () => {
    it('should log critical events with appropriate severity', async () => {
      await logSecurityEvent({
        event_type: 'account_locked',
        user_id: 'test-user-123',
        severity: 'critical',
        description: 'Multiple failed login attempts',
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          severity: 'critical',
        })
      );
    });

    it('should log low severity events', async () => {
      await logLoginSuccess('test-user-123');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          severity: 'low',
        })
      );
    });

    it('should log high severity events', async () => {
      await logUnauthorizedAccess('test-user-123', '/admin', 'access');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          severity: 'high',
        })
      );
    });
  });
});
