/**
 * Tests for sessions.ts API service layer
 *
 * Mocks backendApi and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

const mockGetCurrentUser = vi.fn();
vi.mock('@/lib/api/user-context', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

import { backendApi } from '@/lib/api/backendApi';
import type { BackendAuditLogRow } from '@/lib/api/sessions/audit-log-mapper';
import {
  fetchUserSessions,
  terminateSession,
  terminateAllOtherSessions,
  fetchSecurityEvents,
  logSecurityEvent,
  getMFAStatus,
  enableMFA,
  disableMFA,
  getSecuritySettings,
  updateSecuritySettings,
  fetchAPIKeyInventory,
  fetchAPIKeys,
  createAPIKey,
  revokeAPIKey,
  fetchErrorLogs,
  createErrorLog,
  resolveErrorLog,
  fetchMFAMethods,
  setupMFAMethod,
  verifyMFAMethod,
  removeMFAMethod,
  verifyTOTPCode,
  generateBackupCodes,
  fetchBackupCodesStatus,
  validateBackupCode,
  fetchTrustedDevices,
  addTrustedDevice,
  removeTrustedDevice,
  checkTrustedDevice,
  fetchLoginAttempts,
  logLoginAttempt,
  getFailedLoginCount,
  clearLoginAttempts,
  fetchIPWhitelist,
  addIPToWhitelist,
  removeIPFromWhitelist,
  checkIPWhitelist,
  fetchSecurityAuditEvents,
  fetchAllSecurityAuditEvents,
  createSecurityAuditEvent,
  resolveSecurityAuditEvent,
  fetchImpersonationLogs,
  fetchImpersonationStats,
  endImpersonationSession,
  logImpersonationAction,
  getAuthSession,
  fetchUserSessionsWithDetails,
  fetchTenantSessionSettings,
  deleteUserSessions,
  signOutGlobally,
  updateSessionActivity,
  fetchAuditLogs,
  createAuditLog,
  fetchSecuritySettings,
  getDefaultSecuritySettings,
  fetchUserSecurityPreferences,
  updateUserSecurityPreferences,
  fetchActiveUserSessions,
  revokeUserSession,
  revokeAllUserSessions,
  fetchMFASettings,
  setupMFASettings,
  enableMFASettings,
  disableMFASettings,
} from '@/lib/api/sessions';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);
const mockDelete = vi.mocked(backendApi.delete);

describe('Sessions API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // SESSIONS
  // ============================================================================

  describe('fetchUserSessions', () => {
    it('should get user sessions', async () => {
      mockGet.mockResolvedValue({
        data: {
          items: [{ id: 's1' }],
          pageInfo: { hasMore: false, nextCursor: null },
        },
      });
      const res = await fetchUserSessions('u1');
      expect(mockGet).toHaveBeenCalledWith('/security/sessions/u1', {
        params: { limit: 100 },
      });
      expect(res).toEqual([{ id: 's1' }]);
    });

    it('follows every continuation so older active sessions are not hidden', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: {
            items: [{ id: 'new-session-tag' }],
            pageInfo: { hasMore: true, nextCursor: 'cursor-page-2-tag' },
          },
        })
        .mockResolvedValueOnce({
          data: {
            items: [{ id: 'old-session-tag' }],
            pageInfo: { hasMore: false, nextCursor: null },
          },
        });

      const sessions = await fetchUserSessions('session-user-tag');

      expect(sessions).not.toHaveLength(0);
      expect(sessions.map((session) => session.id)).toEqual([
        'new-session-tag',
        'old-session-tag',
      ]);
      expect(mockGet).toHaveBeenNthCalledWith(
        2,
        '/security/sessions/session-user-tag',
        { params: { limit: 100, cursor: 'cursor-page-2-tag' } },
      );
    });

    it('rejects a claimed continuation that cannot advance', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: {
            items: [{ id: 'first-page-session-tag' }],
            pageInfo: { hasMore: true, nextCursor: 'repeated-cursor-tag' },
          },
        })
        .mockResolvedValueOnce({
          data: {
            items: [{ id: 'second-page-session-tag' }],
            pageInfo: { hasMore: true, nextCursor: 'repeated-cursor-tag' },
          },
        });

      await expect(fetchUserSessions('session-user-tag')).rejects.toThrow(
        'Session inventory pagination did not advance',
      );
    });
  });

  describe('terminateSession', () => {
    it('should delete session', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      await terminateSession('s1');
      expect(mockDelete).toHaveBeenCalledWith('/security/sessions/s1');
    });
  });

  describe('terminateAllOtherSessions', () => {
    it('should terminate other sessions', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await terminateAllOtherSessions('u1', 'current-s');
      expect(mockPost).toHaveBeenCalledWith('/security/sessions/u1/terminate-others', {
        currentSessionId: 'current-s',
      });
    });
  });

  // ============================================================================
  // SECURITY EVENTS
  // ============================================================================

  describe('fetchSecurityEvents', () => {
    it('should get events with limit', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'e1' }] });
      const res = await fetchSecurityEvents('u1', 25);
      expect(mockGet).toHaveBeenCalledWith('/security/events/u1', { params: { limit: 25 } });
      expect(res).toEqual([{ id: 'e1' }]);
    });
  });

  describe('logSecurityEvent', () => {
    it('should post security event', async () => {
      const event = { user_id: 'u1', event_type: 'login' as const, ip_address: '127.0.0.1', user_agent: 'Chrome' };
      mockPost.mockResolvedValue({ data: { id: 'e1', ...event } });
      const res = await logSecurityEvent(event);
      expect(mockPost).toHaveBeenCalledWith('/security/events', event);
      expect(res.id).toBe('e1');
    });
  });

  // ============================================================================
  // MFA
  // ============================================================================

  describe('getMFAStatus', () => {
    it('should get MFA status', async () => {
      mockGet.mockResolvedValue({ data: { enabled: true, method: 'totp' } });
      const res = await getMFAStatus('u1');
      expect(mockGet).toHaveBeenCalledWith('/security/2fa/status');
      expect(res.enabled).toBe(true);
    });
  });

  describe('enableMFA', () => {
    it('should enable MFA', async () => {
      mockPost.mockResolvedValue({ data: { secret: 'abc', qrCode: 'data:image/png' } });
      const res = await enableMFA('u1', 'totp');
      expect(mockPost).toHaveBeenCalledWith('/security/mfa/u1/enable', { method: 'totp' });
      expect(res.secret).toBe('abc');
    });
  });

  describe('disableMFA', () => {
    it('should disable MFA', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await disableMFA('u1');
      expect(mockPost).toHaveBeenCalledWith('/security/mfa/u1/disable');
    });
  });

  // ============================================================================
  // SECURITY SETTINGS
  // ============================================================================

  describe('getSecuritySettings', () => {
    it('should get security settings', async () => {
      mockGet.mockResolvedValue({ data: { require_mfa: true } });
      const res = await getSecuritySettings();
      expect(mockGet).toHaveBeenCalledWith('/security/settings');
      expect(res.require_mfa).toBe(true);
    });
  });

  describe('updateSecuritySettings', () => {
    it('should post settings', async () => {
      mockPost.mockResolvedValue({ data: { require_mfa: true } });
      const res = await updateSecuritySettings('t1', { require_mfa: true });
      expect(mockPost).toHaveBeenCalledWith('/security/settings', { require_mfa: true });
      expect(res.require_mfa).toBe(true);
    });
  });

  // ============================================================================
  // API KEYS
  // ============================================================================

  describe('fetchAPIKeys', () => {
    const enforcement = {
      authenticates_requests: false,
      scopes_enforced: false,
      rate_limit_enforced: false,
      expiry_enforced: false,
      notes: ['Issuance unavailable'],
    };

    it('should get API keys', async () => {
      mockGet.mockResolvedValue({
        data: {
          items: [{ id: 'k1' }],
          total: 1,
          pageInfo: { hasMore: false, nextCursor: null },
          enforcement,
        },
      });
      const res = await fetchAPIKeys();
      expect(mockGet).toHaveBeenCalledWith('/security/api-keys', {
        params: { limit: 100 },
      });
      expect(res).toEqual([{ id: 'k1' }]);
    });

    it('loads every API-key page instead of treating the first 100 as complete', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: {
            items: [{ id: 'k2' }],
            total: 2,
            pageInfo: { hasMore: true, nextCursor: 'k2' },
            enforcement,
          },
        })
        .mockResolvedValueOnce({
          data: {
            items: [{ id: 'k1' }],
            total: 2,
            pageInfo: { hasMore: false, nextCursor: null },
            enforcement,
          },
        });

      await expect(fetchAPIKeys()).resolves.toEqual([{ id: 'k2' }, { id: 'k1' }]);
      expect(mockGet).toHaveBeenLastCalledWith('/security/api-keys', {
        params: { limit: 100, cursor: 'k2' },
      });
    });

    it('preserves the server enforcement disclosure with an empty inventory', async () => {
      mockGet.mockResolvedValue({
        data: {
          items: [],
          total: 0,
          pageInfo: { hasMore: false, nextCursor: null },
          enforcement,
        },
      });

      await expect(fetchAPIKeyInventory()).resolves.toEqual({
        keys: [],
        enforcement,
      });
    });

    it('rejects a response that omits the authoritative enforcement state', async () => {
      mockGet.mockResolvedValue({
        data: {
          items: [],
          total: 0,
          pageInfo: { hasMore: false, nextCursor: null },
        },
      });

      await expect(fetchAPIKeyInventory()).rejects.toThrow(
        'API-key enforcement status is missing',
      );
    });
  });

  describe('createAPIKey', () => {
    it('should create API key', async () => {
      mockPost.mockResolvedValue({ data: { key: { id: 'k1' }, secret: 'sec123' } });
      const res = await createAPIKey({ name: 'Test Key', permissions: ['read'] });
      expect(mockPost).toHaveBeenCalledWith('/security/api-keys', { name: 'Test Key', permissions: ['read'] });
      expect(res.secret).toBe('sec123');
    });
  });

  describe('revokeAPIKey', () => {
    it('should revoke API key', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      await revokeAPIKey('k1');
      expect(mockDelete).toHaveBeenCalledWith('/security/api-keys/k1');
    });
  });

  // ============================================================================
  // ERROR LOGS
  // ============================================================================

  describe('fetchErrorLogs', () => {
    it('should get error logs', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'el1' }] });
      const res = await fetchErrorLogs(undefined, 50);
      expect(mockGet).toHaveBeenCalledWith('/security/error-logs', { params: { limit: 50 } });
      expect(res).toEqual([{ id: 'el1' }]);
    });
  });

  describe('createErrorLog', () => {
    it('should create error log', async () => {
      const log = { error_type: 'runtime', severity: 'high' as const, message: 'crash', context: {} };
      mockPost.mockResolvedValue({ data: { id: 'el1', ...log } });
      const res = await createErrorLog(log);
      expect(mockPost).toHaveBeenCalledWith('/security/error-logs', log);
      expect(res.id).toBe('el1');
    });
  });

  describe('resolveErrorLog', () => {
    it('should resolve error', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await resolveErrorLog('el1');
      expect(mockPost).toHaveBeenCalledWith('/security/error-logs/el1/resolve');
    });
  });

  // ============================================================================
  // MFA METHODS
  // ============================================================================

  describe('fetchMFAMethods', () => {
    it('derives methods from the real /status route (no .../methods 404)', async () => {
      mockGet.mockResolvedValue({ data: { enabled: true, method: 'totp', verified: true } });
      const res = await fetchMFAMethods('u1');
      expect(mockGet).toHaveBeenCalledWith('/security/2fa/status');
      expect(res).toEqual([
        expect.objectContaining({ id: 'u1', method: 'totp', is_verified: true }),
      ]);
    });

    it('returns an empty list when MFA is disabled', async () => {
      mockGet.mockResolvedValue({ data: { enabled: false } });
      const res = await fetchMFAMethods('u1');
      expect(res).toEqual([]);
    });
  });

  describe('setupMFAMethod', () => {
    it('enrolls via the server-side /enable route without shipping a client secret', async () => {
      mockPost.mockResolvedValue({ data: { secret: 'SRV', qrCode: 'data:img' } });
      const res = await setupMFAMethod('u1', 'totp');
      expect(mockPost).toHaveBeenCalledWith('/security/mfa/u1/enable', { method: 'totp' });
      expect(res).toMatchObject({ method: 'totp', secret: 'SRV', qrCode: 'data:img', is_verified: false });
    });
  });

  describe('verifyMFAMethod', () => {
    it('should verify method', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await verifyMFAMethod('mfa1');
      expect(mockPost).toHaveBeenCalledWith('/security/mfa/methods/mfa1/verify');
    });
  });

  describe('removeMFAMethod', () => {
    it('should remove method', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      await removeMFAMethod('mfa1');
      expect(mockDelete).toHaveBeenCalledWith('/security/mfa/methods/mfa1');
    });
  });

  describe('verifyTOTPCode', () => {
    it('verifies via the hardened per-user route, deriving userId from the session (no secret leaves the browser)', async () => {
      mockGetCurrentUser.mockResolvedValue({ id: 'user-9' });
      mockPost.mockResolvedValue({ data: { valid: true } });
      const res = await verifyTOTPCode('123456', 'secret');
      expect(mockPost).toHaveBeenCalledWith('/security/mfa/user-9/verify', { code: '123456' });
      // The secret must NOT be shipped to the backend anymore.
      expect(mockPost.mock.calls[0][1]).not.toHaveProperty('secret');
      expect(res.valid).toBe(true);
    });

    it('returns an explicit invalid result instead of throwing when no user is authenticated', async () => {
      mockGetCurrentUser.mockResolvedValue(null);
      const res = await verifyTOTPCode('123456');
      expect(res.valid).toBe(false);
      expect(res.message).toBe('Not authenticated');
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // BACKUP CODES
  // ============================================================================

  describe('generateBackupCodes', () => {
    it('should generate codes', async () => {
      mockPost.mockResolvedValue({ data: { codes: ['code1', 'code2'] } });
      const res = await generateBackupCodes('u1');
      expect(mockPost).toHaveBeenCalledWith('/security/mfa/u1/backup-codes/regenerate');
      expect(res).toEqual(['code1', 'code2']);
    });
  });

  describe('fetchBackupCodesStatus', () => {
    it('should get codes status', async () => {
      mockGet.mockResolvedValue({ data: { total: 10, used: 2 } });
      const res = await fetchBackupCodesStatus('u1');
      expect(res).toEqual({ total: 10, used: 2 });
    });
  });

  describe('validateBackupCode', () => {
    it('should validate code', async () => {
      mockPost.mockResolvedValue({ data: { valid: true } });
      const res = await validateBackupCode('u1', 'code1');
      expect(mockPost).toHaveBeenCalledWith('/security/mfa/u1/backup-codes/validate', { code: 'code1' });
      expect(res.valid).toBe(true);
    });
  });

  // ============================================================================
  // TRUSTED DEVICES
  // ============================================================================

  describe('fetchTrustedDevices', () => {
    it('should get devices', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'd1' }] });
      const res = await fetchTrustedDevices('u1');
      expect(mockGet).toHaveBeenCalledWith('/security/devices/u1/trusted');
      expect(res).toEqual([{ id: 'd1' }]);
    });
  });

  describe('addTrustedDevice', () => {
    it('should add trusted device', async () => {
      const deviceInfo = { device_fingerprint: 'fp1', device_name: 'Chrome', device_type: 'desktop', browser: 'Chrome', os: 'Windows', ip_address: '127.0.0.1' };
      mockPost.mockResolvedValue({ data: { id: 'd1', ...deviceInfo } });
      const res = await addTrustedDevice('u1', deviceInfo);
      expect(mockPost).toHaveBeenCalledWith('/security/devices/u1/trusted', deviceInfo);
      expect(res.id).toBe('d1');
    });
  });

  describe('removeTrustedDevice', () => {
    it('should remove device', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      await removeTrustedDevice('d1');
      expect(mockDelete).toHaveBeenCalledWith('/security/devices/trusted/d1');
    });
  });

  describe('checkTrustedDevice', () => {
    it('should check device', async () => {
      mockPost.mockResolvedValue({ data: { isTrusted: true } });
      const res = await checkTrustedDevice('u1', 'fp1');
      expect(mockPost).toHaveBeenCalledWith('/security/devices/u1/check', { fingerprint: 'fp1' });
      expect(res.isTrusted).toBe(true);
    });
  });

  // ============================================================================
  // LOGIN ATTEMPTS
  // ============================================================================

  describe('fetchLoginAttempts', () => {
    it('should get login attempts', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'la1' }] });
      const res = await fetchLoginAttempts('u1', 10);
      expect(mockGet).toHaveBeenCalledWith('/security/login-attempts/u1', { params: { limit: 10 } });
      expect(res).toEqual([{ id: 'la1' }]);
    });
  });

  describe('logLoginAttempt', () => {
    it('should log attempt', async () => {
      const attempt = { email: 'test@test.com', ip_address: '127.0.0.1', user_agent: 'Chrome', success: false, failure_reason: 'bad password' };
      mockPost.mockResolvedValue({ data: undefined });
      await logLoginAttempt(attempt);
      expect(mockPost).toHaveBeenCalledWith('/security/login-attempts', attempt);
    });
  });

  describe('getFailedLoginCount', () => {
    it('should get failed count', async () => {
      mockGet.mockResolvedValue({ data: { count: 3 } });
      const res = await getFailedLoginCount('user@test.com');
      expect(res).toBe(3);
    });
  });

  describe('clearLoginAttempts', () => {
    it('should clear attempts', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      await clearLoginAttempts('u1');
      expect(mockDelete).toHaveBeenCalledWith('/security/login-attempts/u1');
    });
  });

  // ============================================================================
  // IP WHITELIST
  // ============================================================================

  describe('fetchIPWhitelist', () => {
    it('should get whitelist', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'ip1' }] });
      const res = await fetchIPWhitelist();
      expect(mockGet).toHaveBeenCalledWith('/security/ip-whitelist');
      expect(res).toEqual([{ id: 'ip1' }]);
    });
  });

  describe('addIPToWhitelist', () => {
    it('should add IP', async () => {
      const entry = { tenant_id: 't1', ip_address: '10.0.0.1', is_active: true };
      mockPost.mockResolvedValue({ data: { id: 'ip1', ...entry } });
      const res = await addIPToWhitelist(entry);
      expect(mockPost).toHaveBeenCalledWith('/security/ip-whitelist', entry);
      expect(res.id).toBe('ip1');
    });
  });

  describe('removeIPFromWhitelist', () => {
    it('should remove IP', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      await removeIPFromWhitelist('ip1');
      expect(mockDelete).toHaveBeenCalledWith('/security/ip-whitelist/ip1');
    });
  });

  describe('checkIPWhitelist', () => {
    it('should check IP', async () => {
      mockPost.mockResolvedValue({ data: { isWhitelisted: true } });
      const res = await checkIPWhitelist('10.0.0.1');
      expect(mockPost).toHaveBeenCalledWith('/security/ip-whitelist/check', { ip: '10.0.0.1' });
      expect(res.isWhitelisted).toBe(true);
    });
  });

  // ============================================================================
  // SECURITY AUDIT EVENTS
  // ============================================================================

  describe('fetchSecurityAuditEvents', () => {
    it('should get audit events', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'sae1' }],
          meta: { total: 1, limit: 50, hasMore: false, nextCursor: null },
        },
      });
      const res = await fetchSecurityAuditEvents(50, { resolved: false });
      expect(mockGet).toHaveBeenCalledWith('/security/audit-logs', {
        params: { limit: 50, resolved: false },
      });
      expect(res).toEqual([{ id: 'sae1' }]);
    });

    it('walks beyond the newest 100 to retain an older unresolved critical event', async () => {
      const newer = Array.from({ length: 100 }, (_, index) => ({
        id: `newer-${index}`,
        severity: 'high',
        resolved: false,
      }));
      const olderCritical = {
        id: 'older-critical',
        severity: 'critical',
        resolved: false,
      };
      mockGet
        .mockResolvedValueOnce({
          data: {
            data: newer,
            meta: { total: 101, limit: 100, hasMore: true, nextCursor: 'older' },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: [olderCritical],
            meta: { total: 101, limit: 100, hasMore: false, nextCursor: null },
          },
        });

      const events = await fetchAllSecurityAuditEvents({
        resolved: false,
      });
      expect(events).toHaveLength(101);
      expect(events.at(-1)).toEqual(olderCritical);
      expect(mockGet).toHaveBeenNthCalledWith(2, '/security/audit-logs', {
        params: { limit: 100, resolved: false, after: 'older' },
      });
    });

    it('passes severity to the backend before pagination', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [],
          meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
        },
      });
      await fetchAllSecurityAuditEvents({ resolved: false, severity: 'critical' });
      expect(mockGet).toHaveBeenCalledWith('/security/audit-logs', {
        params: { limit: 100, resolved: false, severity: 'critical' },
      });
    });
  });

  describe('createSecurityAuditEvent', () => {
    it('should create audit event', async () => {
      const event = { tenant_id: 't1', event_type: 'login', severity: 'low' as const, description: 'User logged in' };
      mockPost.mockResolvedValue({ data: { id: 'sae1', ...event } });
      const res = await createSecurityAuditEvent(event);
      // tenant_id is derived server-side; only the LogSecurityEventDto payload
      // is sent to the real POST /security/events route.
      expect(mockPost).toHaveBeenCalledWith('/security/events', {
        event_type: 'login',
        severity: 'low',
        description: 'User logged in',
        ip_address: undefined,
      });
      expect(res.id).toBe('sae1');
    });
  });

  describe('resolveSecurityAuditEvent', () => {
    it('should resolve event', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await resolveSecurityAuditEvent('sae1');
      expect(mockPost).toHaveBeenCalledWith('/security/audit-events/sae1/resolve');
    });
  });

  // ============================================================================
  // IMPERSONATION
  // ============================================================================

  describe('fetchImpersonationLogs', () => {
    it('should get logs with default limit and tenant-from-JWT (no tenant_id sent)', async () => {
      mockGet.mockResolvedValue({
        data: {
          items: [{ id: 'il1' }],
          total: 1,
          pageInfo: { hasMore: false, nextCursor: null },
        },
      });
      const res = await fetchImpersonationLogs();
      expect(mockGet).toHaveBeenCalledWith('/auth/impersonation/logs', { params: { limit: 100 } });
      expect(res).toEqual([{ id: 'il1' }]);
    });

    it('should forward filters as query params', async () => {
      mockGet.mockResolvedValue({
        data: {
          items: [],
          total: 0,
          pageInfo: { hasMore: false, nextCursor: null },
        },
      });
      await fetchImpersonationLogs({
        limit: 50,
        startDate: '2026-01-01',
        endDate: '2026-02-01',
        impersonatorId: 'a1',
        impersonatedId: 't1',
        isActive: true,
      });
      expect(mockGet).toHaveBeenCalledWith('/auth/impersonation/logs', {
        params: {
          limit: 50,
          startDate: '2026-01-01',
          endDate: '2026-02-01',
          impersonatorId: 'a1',
          impersonatedId: 't1',
          isActive: 'true',
        },
      });
    });
  });

  describe('fetchImpersonationStats', () => {
    it('should get stats with default period', async () => {
      mockGet.mockResolvedValue({ data: { total_sessions: 10 } });
      const res = await fetchImpersonationStats();
      expect(mockGet).toHaveBeenCalledWith('/auth/impersonation/stats', { params: { periodDays: 30 } });
      expect(res.total_sessions).toBe(10);
    });

    it('should forward an explicit period', async () => {
      mockGet.mockResolvedValue({ data: { total_sessions: 1 } });
      await fetchImpersonationStats(7);
      expect(mockGet).toHaveBeenCalledWith('/auth/impersonation/stats', { params: { periodDays: 7 } });
    });
  });

  describe('endImpersonationSession', () => {
    it('should end session', async () => {
      // Canonical route lives under the auth controller (@Controller('auth')).
      mockPost.mockResolvedValue({ data: undefined });
      await endImpersonationSession('is1');
      expect(mockPost).toHaveBeenCalledWith('/auth/impersonation/is1/end');
    });
  });

  describe('logImpersonationAction', () => {
    it('should log action', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await logImpersonationAction('is1', 'viewed_grades');
      expect(mockPost).toHaveBeenCalledWith('/auth/impersonation/is1/log-action', { action: 'viewed_grades' });
    });
  });

  // ============================================================================
  // SESSION MANAGEMENT
  // ============================================================================

  describe('getAuthSession', () => {
    it('should get auth session', async () => {
      mockGet.mockResolvedValue({ data: { id: 'as1' } });
      const res = await getAuthSession();
      expect(mockGet).toHaveBeenCalledWith('/security/session/current');
      expect(res?.id).toBe('as1');
    });

    it('propagates current-session lookup errors', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      await expect(getAuthSession()).rejects.toThrow('fail');
    });
  });

  describe('fetchUserSessionsWithDetails', () => {
    it('should get sessions with details', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 's1' }] });
      const res = await fetchUserSessionsWithDetails('u1');
      expect(mockGet).toHaveBeenCalledWith('/security/sessions/u1/details');
      expect(res).toEqual([{ id: 's1' }]);
    });
  });

  describe('fetchTenantSessionSettings', () => {
    it('should get session settings', async () => {
      mockGet.mockResolvedValue({ data: { max_concurrent_sessions: 5 } });
      const res = await fetchTenantSessionSettings();
      expect(res.max_concurrent_sessions).toBe(5);
    });
  });

  describe('deleteUserSessions', () => {
    it('should delete sessions', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await deleteUserSessions('u1', ['s1', 's2']);
      expect(mockPost).toHaveBeenCalledWith('/security/sessions/u1/delete', { sessionIds: ['s1', 's2'] });
    });
  });

  describe('signOutGlobally', () => {
    it('should sign out globally', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await signOutGlobally('u1');
      expect(mockPost).toHaveBeenCalledWith('/security/sessions/u1/sign-out-all');
    });
  });

  describe('updateSessionActivity', () => {
    it('should update activity', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await updateSessionActivity('s1');
      expect(mockPost).toHaveBeenCalledWith('/security/sessions/s1/activity');
    });
  });

  // ============================================================================
  // AUDIT LOGS (sessions module)
  // ============================================================================

  describe('fetchAuditLogs', () => {
    it('sends audit filters to the backend before its result cap', async () => {
      const rows: BackendAuditLogRow[] = [
        {
          id: 'al1',
          tenant_id: 'tenant-1',
          user_id: 'u1',
          action: 'login',
          resource_type: 'session',
          resource_id: 'session-1',
          changes: { method: 'password' },
          ip_address: '192.0.2.1',
          user_agent: 'test-agent',
          status: 'success',
          error_message: null,
          created_at: '2026-07-29T08:00:00.000Z',
          updated_at: null,
        },
        {
          id: 'al2',
          tenant_id: 'tenant-1',
          user_id: 'u1',
          action: 'logout',
          resource_type: 'session',
          resource_id: 'session-2',
          changes: null,
          ip_address: null,
          user_agent: null,
          status: 'success',
          error_message: null,
          created_at: '2026-07-29T07:00:00.000Z',
          updated_at: null,
        },
        {
          id: 'al3',
          tenant_id: 'tenant-1',
          user_id: 'u2',
          action: 'login',
          resource_type: 'session',
          resource_id: 'session-3',
          changes: null,
          ip_address: null,
          user_agent: null,
          status: 'success',
          error_message: null,
          created_at: '2026-07-29T06:00:00.000Z',
          updated_at: null,
        },
      ];
      mockGet.mockResolvedValue({
        data: {
          data: [rows[0]],
          meta: { page: 1, limit: 1, hasMore: true },
        },
      });

      const res = await fetchAuditLogs({ userId: 'u1', limit: 1 });

      expect(mockGet).toHaveBeenCalledWith('/settings/audit-logs', {
        params: { user_id: 'u1', limit: 1, page: 1 },
      });
      expect(res).toEqual([
        expect.objectContaining({
          id: 'al1',
          user_id: 'u1',
          action: 'login',
          entity_type: 'session',
          entity_id: 'session-1',
        }),
      ]);
    });
  });

  describe('createAuditLog', () => {
    it('should POST to the real /audit-logs write route (not the GET-only /security/audit-logs)', async () => {
      mockPost.mockResolvedValue({ data: { id: 'al1', action: 'login' } });
      const res = await createAuditLog({ action: 'login' });
      // Must target the registered AuditController write route, never the
      // GET-only /security/audit-logs (which 404s on POST).
      expect(mockPost).toHaveBeenCalledWith('/audit-logs', { action: 'login' });
      expect(mockPost).not.toHaveBeenCalledWith(
        '/security/audit-logs',
        expect.anything(),
      );
      expect(res.id).toBe('al1');
    });

    it('sends only fields the backend CreateAuditLogDto whitelists and omits empty optionals', async () => {
      mockPost.mockResolvedValue({ data: { id: 'al2', action: 'void_invoice' } });
      await createAuditLog({
        action: 'void_invoice',
        entity_type: 'invoice',
        entity_id: '11111111-1111-4111-8111-111111111111',
        metadata: { correlationId: 'corr-9' },
      });
      expect(mockPost).toHaveBeenCalledWith('/audit-logs', {
        action: 'void_invoice',
        entity_type: 'invoice',
        entity_id: '11111111-1111-4111-8111-111111111111',
        metadata: { correlationId: 'corr-9' },
      });
    });

    it('omits empty entity_id/entity_type/metadata so the UUID/whitelist constraints never 400', async () => {
      mockPost.mockResolvedValue({ data: { id: 'al3', action: 'login' } });
      await createAuditLog({ action: 'login', entity_id: '', entity_type: '' });
      expect(mockPost).toHaveBeenCalledWith('/audit-logs', { action: 'login' });
    });
  });

  // ============================================================================
  // SECURITY SETTINGS (typed)
  // ============================================================================

  describe('fetchSecuritySettings', () => {
    it('should get typed security settings', async () => {
      mockGet.mockResolvedValue({ data: { require_mfa: false, password_min_length: 8 } });
      const res = await fetchSecuritySettings();
      expect(res.password_min_length).toBe(8);
    });
  });

  describe('getDefaultSecuritySettings', () => {
    it('should return defaults', () => {
      const defaults = getDefaultSecuritySettings();
      expect(defaults.require_mfa).toBe(false);
      expect(defaults.session_timeout_minutes).toBe(60);
      expect(defaults.password_min_length).toBe(8);
      expect(defaults.password_require_special).toBe(true);
      expect(defaults.max_login_attempts).toBe(5);
      expect(defaults.lockout_duration_minutes).toBe(15);
      expect(defaults.ip_whitelist_enabled).toBe(false);
    });
  });

  describe('user security preferences', () => {
    it('fetchUserSecurityPreferences GETs /security/user-preferences', async () => {
      mockGet.mockResolvedValue({
        data: { two_factor_enabled: true, profile_visibility: 'private' },
      });
      const res = await fetchUserSecurityPreferences();
      expect(mockGet).toHaveBeenCalledWith('/security/user-preferences');
      expect(res.two_factor_enabled).toBe(true);
    });

    it('updateUserSecurityPreferences PUTs the prefs body (tenant/user never sent)', async () => {
      const mockPut = vi.mocked(backendApi.put);
      mockPut.mockResolvedValue({ data: { two_factor_enabled: true } });
      const body = {
        two_factor_enabled: true,
        two_factor_method: 'authenticator' as const,
      };
      const res = await updateUserSecurityPreferences(body);
      expect(mockPut).toHaveBeenCalledWith('/security/user-preferences', body);
      expect(res.two_factor_enabled).toBe(true);
    });
  });

  // ============================================================================
  // ACTIVE SESSIONS & REVOKE
  // ============================================================================

  describe('fetchActiveUserSessions', () => {
    it('uses the literal self-service route when no admin target is supplied', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 's1' }] });
      const res = await fetchActiveUserSessions();
      expect(mockGet).toHaveBeenCalledWith('/security/sessions/me');
      expect(res).toEqual([{ id: 's1' }]);
    });

    it('preserves the detailed admin-user route for an explicit target', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 's-admin' }] });
      const res = await fetchActiveUserSessions('user-1');
      expect(mockGet).toHaveBeenCalledWith(
        '/security/sessions/user-1/details',
      );
      expect(res).toEqual([{ id: 's-admin' }]);
    });
  });

  describe('revokeUserSession', () => {
    it('should revoke session', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      await revokeUserSession('s1');
      expect(mockDelete).toHaveBeenCalledWith('/security/sessions/s1');
    });
  });

  describe('revokeAllUserSessions', () => {
    it('should revoke all sessions', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await revokeAllUserSessions('u1');
      expect(mockPost).toHaveBeenCalledWith('/security/sessions/u1/revoke-all');
    });
  });

  // ============================================================================
  // MFA SETTINGS
  // ============================================================================

  describe('fetchMFASettings', () => {
    it('should read MFA status from the MFA-exempt self-service route', async () => {
      mockGet.mockResolvedValue({ data: { enabled: true, method: 'totp', verified: false } });
      const res = await fetchMFASettings('u1');
      expect(mockGet).toHaveBeenCalledWith('/security/2fa/status');
      expect(res?.enabled).toBe(true);
      expect(res?.verified).toBe(false);
    });

    it('propagates a status outage instead of reporting MFA as absent', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      await expect(fetchMFASettings('u1')).rejects.toThrow('fail');
    });
  });

  describe('setupMFASettings', () => {
    it('should setup MFA', async () => {
      mockPost.mockResolvedValue({ data: { secret: 'abc' } });
      const res = await setupMFASettings('u1', 'totp');
      expect(mockPost).toHaveBeenCalledWith('/security/mfa/u1/enable', { method: 'totp' });
      expect(res.secret).toBe('abc');
    });
  });

  describe('enableMFASettings', () => {
    it('should verify the TOTP code via the :userId/verify route (not /enable)', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await enableMFASettings('u1', '123456');
      expect(mockPost).toHaveBeenCalledWith('/security/mfa/u1/verify', { code: '123456' });
    });
  });

  describe('disableMFASettings', () => {
    it('should disable MFA', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await disableMFASettings('u1');
      expect(mockPost).toHaveBeenCalledWith('/security/2fa/disable');
    });
  });
});
