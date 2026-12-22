import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { EnableMfaDto } from './dto/security.dto';
import { SecurityController } from './security.controller';
import { SecurityEventsController } from './security-events.controller';
import { SecurityMfaController } from './security-mfa.controller';
import { SecurityService } from './security.service';
import { SecurityMfaBackupCodesService } from './security-mfa-backup-codes.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SameTenantUserGuard } from './same-tenant-user.guard';
import { SecuritySettingsService } from './security-settings.service';
import { AuditDisclosureGuard } from '../audit/audit-disclosure.guard';

const requestFor = (user: Record<string, string>): Request => {
  const base: Request = Object.create(null);
  return Object.assign(base, { user });
};

// Mock dynamic imports used in enableMfa
jest.mock('otplib', () => ({
  generateSecret: jest.fn().mockReturnValue('MOCKSECRET'),
  generateURI: jest
    .fn()
    .mockReturnValue('otpauth://totp/BrightPath:user-1?secret=MOCKSECRET'),
  verify: jest.fn().mockResolvedValue(true),
}));

jest.mock('qrcode', () => ({
  toDataURL: jest.fn().mockResolvedValue('data:image/png;base64,mockQR'),
}));

describe('SecurityController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: SecurityController &
    SecurityMfaController &
    SecurityEventsController;

  const mockSecurityService = {
    executeFetchUserSessions: jest.fn(),
    executeTerminateSession: jest.fn(),
    executeTerminateAllOtherSessions: jest.fn(),
    executeTerminateAllOtherSessionsForTenant: jest.fn(),
    terminateAllSessions: jest.fn(),
    fetchSecurityEvents: jest.fn(),
    logSecurityEvent: jest.fn(),
    assertUserInTenant: jest.fn().mockResolvedValue(undefined),
    getMFAStatus: jest.fn(),
    getMFASecret: jest.fn(),
    enableMFA: jest.fn(),
    disableMFA: jest.fn(),
    fetchTrustedDevices: jest.fn(),
    fetchAuditLogs: jest.fn(),
  };

  const mockBackupCodesService = {
    regenerate: jest
      .fn()
      .mockResolvedValue(Array.from({ length: 10 }, (_, i) => `code-${i}`)),
    verifyMfa: jest.fn(),
    consume: jest.fn(),
    remaining: jest.fn(),
  };

  const mockSettingsService = {
    getSessionDetails: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        SecurityController,
        SecurityMfaController,
        SecurityEventsController,
      ],
      providers: [
        { provide: SecurityService, useValue: mockSecurityService },
        { provide: SecuritySettingsService, useValue: mockSettingsService },
        {
          provide: SecurityMfaBackupCodesService,
          useValue: mockBackupCodesService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SameTenantUserGuard)
      .useValue({ canActivate: () => true })
      // Audit-log disclosure is enforced (and tested) by the guard itself in
      // audit/audit.controller.spec.ts and security-audit-fr-*.spec.ts.
      .overrideGuard(AuditDisclosureGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const _baseCtrl = module.get<SecurityController>(SecurityController);
    const _mfaCtrl = module.get<SecurityMfaController>(SecurityMfaController);
    const _eventsCtrl = module.get<SecurityEventsController>(
      SecurityEventsController,
    );
    controller = Object.assign(
      Object.create(null),
      _baseCtrl,
      _mfaCtrl,
      _eventsCtrl,
    ) as any;
    for (const ctrl of [_baseCtrl, _mfaCtrl, _eventsCtrl]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ========== SESSIONS ==========

  describe('getMySessionDetails', () => {
    it('derives both scopes from the authenticated caller', async () => {
      const sessions = [{ id: 'session-1', is_current: true }];
      mockSettingsService.getSessionDetails.mockResolvedValue(sessions);
      const req = {
        user: {
          sub: 'caller-1',
          tenant_id: 'tenant-1',
          sessionId: 'jwt-session-1',
        },
      } as any;

      await expect(controller.getMySessionDetails(req)).resolves.toEqual(
        sessions,
      );
      expect(mockSettingsService.getSessionDetails).toHaveBeenCalledWith(
        'caller-1',
        'tenant-1',
        'jwt-session-1',
        { tenantWide: true, organizationIds: [] },
      );
    });
  });

  describe('getUserSessions', () => {
    it('returns sessions, passing the caller tenant for the ownership check', async () => {
      const sessions = {
        items: [{ id: 's-1', device: 'Chrome' }],
        pageInfo: { hasMore: false, nextCursor: null },
      };
      const req = { user: { tenant_id: 'tenant-1' } } as any;
      const query = { limit: 40 };
      mockSecurityService.executeFetchUserSessions.mockResolvedValue(sessions);
      const result = await controller.getUserSessions(req, 'user-1', query);
      expect(result).toEqual(sessions);
      expect(mockSecurityService.executeFetchUserSessions).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        query,
      );
    });

    it('should propagate errors', async () => {
      const req = { user: { tenant_id: 'tenant-1' } } as any;
      mockSecurityService.executeFetchUserSessions.mockRejectedValue(
        new Error('fail'),
      );
      await expect(
        controller.getUserSessions(req, 'user-1', {}),
      ).rejects.toThrow('fail');
    });
  });

  describe('terminateSession', () => {
    it('should terminate a session and extract userId from request', async () => {
      mockSecurityService.executeTerminateSession.mockResolvedValue({
        success: true,
      });
      const req = { user: { sub: 'user-1' } } as any;
      const result = await controller.terminateSession('session-1', req);
      expect(result).toEqual({ success: true });
      expect(mockSecurityService.executeTerminateSession).toHaveBeenCalledWith(
        'session-1',
        'user-1',
      );
    });

    it('should refuse with a 401 when sub is missing', async () => {
      mockSecurityService.executeTerminateSession.mockResolvedValue({
        success: true,
      });
      const req = { user: {} } as any;
      await expect(
        Promise.resolve().then(() =>
          controller.terminateSession('session-1', req),
        ),
      ).rejects.toThrow(UnauthorizedException);
      expect(
        mockSecurityService.executeTerminateSession,
      ).not.toHaveBeenCalled();
    });
  });

  describe('terminateOthers', () => {
    it('should terminate other sessions for the user', async () => {
      mockSecurityService.executeTerminateAllOtherSessionsForTenant.mockResolvedValue(
        { terminated: 3 },
      );
      const result = await controller.terminateOthers(
        { user: { tenant_id: 'tenant-1' } } as any,
        'user-1',
        { currentSessionId: 'keep-this' } as any,
      );
      expect(result).toEqual({ terminated: 3 });
      expect(
        mockSecurityService.executeTerminateAllOtherSessionsForTenant,
      ).toHaveBeenCalledWith('user-1', 'keep-this', 'tenant-1');
    });
  });

  // NOTE: these self-service handlers are reached at runtime via the literal
  // `sessions/me/*` routes, which MUST be declared in the controller BEFORE the
  // parameterized `sessions/:userId/*` admin routes (Express matches in
  // declaration order). These direct-call unit tests exercise the handler logic
  // but do NOT catch a route-ordering regression — if a new `:userId` route is
  // ever added above the `me/*` routes, `sessions/me/terminate-others` would be
  // shadowed by the admin handler. Keep the literal `me/*` routes first.
  describe('terminateMyOtherSessions', () => {
    it('should terminate other sessions for current user (self-service)', async () => {
      mockSecurityService.executeTerminateAllOtherSessions.mockResolvedValue({
        terminated: 2,
      });
      const req = { user: { sub: 'me-1' } } as any;
      const result = await controller.terminateMyOtherSessions(req, {
        currentSessionId: 'current',
      } as any);
      expect(result).toEqual({ terminated: 2 });
      expect(
        mockSecurityService.executeTerminateAllOtherSessions,
      ).toHaveBeenCalledWith('me-1', 'current');
    });

    it('should refuse with a 401 when sub is missing', async () => {
      mockSecurityService.executeTerminateAllOtherSessions.mockResolvedValue({
        terminated: 0,
      });
      const req = { user: {} } as any;
      await expect(
        Promise.resolve().then(() =>
          controller.terminateMyOtherSessions(req, {
            currentSessionId: 'c',
          }),
        ),
      ).rejects.toThrow(UnauthorizedException);
      expect(
        mockSecurityService.executeTerminateAllOtherSessions,
      ).not.toHaveBeenCalled();
    });
  });

  describe('terminateAllMySessions', () => {
    it('should terminate all sessions for current user', async () => {
      mockSecurityService.terminateAllSessions.mockResolvedValue({
        terminated: 5,
      });
      const req = { user: { sub: 'me-1' } } as any;
      const result = await controller.terminateAllMySessions(req);
      expect(result).toEqual({ terminated: 5 });
      expect(mockSecurityService.terminateAllSessions).toHaveBeenCalledWith(
        'me-1',
      );
    });

    it('should refuse with a 401 when sub missing', async () => {
      mockSecurityService.terminateAllSessions.mockResolvedValue({
        terminated: 0,
      });
      const req = { user: {} } as any;
      await expect(
        Promise.resolve().then(() => controller.terminateAllMySessions(req)),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockSecurityService.terminateAllSessions).not.toHaveBeenCalled();
    });
  });

  // ========== SECURITY EVENTS ==========

  describe('getSecurityEvents', () => {
    const req = { user: { tenant_id: 'tenant-1' } } as any;

    it('should default to limit 50 and pass the caller tenant', async () => {
      const events = [{ id: 'e-1', event_type: 'login' }];
      mockSecurityService.fetchSecurityEvents.mockResolvedValue(events);
      const result = await controller.getSecurityEvents('user-1', req);
      expect(result).toEqual(events);
      expect(mockSecurityService.fetchSecurityEvents).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        50,
      );
    });

    it('should clamp an over-large limit down to 100', async () => {
      mockSecurityService.fetchSecurityEvents.mockResolvedValue([]);
      await controller.getSecurityEvents('user-1', req, 9999);
      expect(mockSecurityService.fetchSecurityEvents).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        100,
      );
    });

    it('should convert and pass limit when provided', async () => {
      mockSecurityService.fetchSecurityEvents.mockResolvedValue([]);
      await controller.getSecurityEvents('user-1', req, 10);
      expect(mockSecurityService.fetchSecurityEvents).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        10,
      );
    });

    it('refuses with a 403 when the JWT has no tenant', async () => {
      mockSecurityService.fetchSecurityEvents.mockResolvedValue([]);
      mockSecurityService.fetchSecurityEvents.mockClear();
      await expect(
        Promise.resolve().then(() =>
          controller.getSecurityEvents('user-1', { user: {} }, 10),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSecurityService.fetchSecurityEvents).not.toHaveBeenCalled();
    });

    it('should clamp 0/NaN to the default and a negative to 1', async () => {
      mockSecurityService.fetchSecurityEvents.mockResolvedValue([]);
      await controller.getSecurityEvents('user-1', req, 0 as any);
      expect(mockSecurityService.fetchSecurityEvents).toHaveBeenLastCalledWith(
        'user-1',
        'tenant-1',
        50,
      );
      await controller.getSecurityEvents('user-1', req, 'abc' as any);
      expect(mockSecurityService.fetchSecurityEvents).toHaveBeenLastCalledWith(
        'user-1',
        'tenant-1',
        50,
      );
      await controller.getSecurityEvents('user-1', req, -5 as any);
      expect(mockSecurityService.fetchSecurityEvents).toHaveBeenLastCalledWith(
        'user-1',
        'tenant-1',
        1,
      );
    });
  });

  describe('logEvent', () => {
    it('should log a security event with tenant derived from the JWT', async () => {
      mockSecurityService.logSecurityEvent.mockResolvedValue({ id: 'e-1' });
      const dto = {
        user_id: 'user-1',
        event_type: 'login_failure',
        severity: 'high',
        description: 'Failed login',
        // Spoofed: the DTO no longer accepts ip_address, and the audit row must
        // record the CONNECTION address, never a client-asserted one.
        ip_address: '1.2.3.4',
      };
      const req = {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        ip: '203.0.113.9',
      } as any;
      const result = await controller.logEvent(dto as any, req);
      expect(result).toEqual({ id: 'e-1' });
      expect(mockSecurityService.logSecurityEvent).toHaveBeenCalledWith({
        tenant_id: 'tenant-1',
        user_id: 'user-1',
        event_type: 'login_failure',
        severity: 'high',
        description: 'Failed login',
        ip_address: '203.0.113.9',
      });
    });

    it('should IGNORE a client-supplied tenant_id and use the JWT tenant', async () => {
      mockSecurityService.logSecurityEvent.mockResolvedValue({ id: 'e-forge' });
      // A malicious caller tries to forge an audit entry for another tenant.
      const dto = {
        tenant_id: 'attacker-tenant',
        user_id: 'user-1',
        event_type: 'login_failure',
        description: 'forged',
      };
      const req = {
        user: { sub: 'real-user', tenant_id: 'real-tenant' },
      };
      await controller.logEvent(dto as any, req);
      expect(mockSecurityService.logSecurityEvent).toHaveBeenCalledWith(
        expect.objectContaining({ tenant_id: 'real-tenant' }),
      );
      expect(mockSecurityService.logSecurityEvent).not.toHaveBeenCalledWith(
        expect.objectContaining({ tenant_id: 'attacker-tenant' }),
      );
    });

    it('should refuse with a 403 when the JWT has no tenant', async () => {
      mockSecurityService.logSecurityEvent.mockResolvedValue({ id: 'e-3' });
      const dto = {
        user_id: 'user-1',
        event_type: 'login_failure',
        description: 'no tenant on token',
      };
      const req = { user: {} } as any;
      mockSecurityService.logSecurityEvent.mockClear();
      await expect(
        Promise.resolve().then(() => controller.logEvent(dto, req)),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSecurityService.logSecurityEvent).not.toHaveBeenCalled();
    });

    it('should fall back to the caller sub when user_id is omitted', async () => {
      mockSecurityService.logSecurityEvent.mockResolvedValue({ id: 'e-4' });
      const dto = {
        event_type: 'login_failure',
        description: 'self event',
      };
      const req = { user: { sub: 'caller-1', tenant_id: 'tenant-1' } } as any;
      await controller.logEvent(dto as any, req);
      expect(mockSecurityService.logSecurityEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 'tenant-1',
          user_id: 'caller-1',
        }),
      );
    });

    it('should clamp a client-supplied foreign user_id to the authenticated caller', async () => {
      mockSecurityService.logSecurityEvent.mockResolvedValue({ id: 'e-5' });
      const dto = {
        user_id: 'other-user',
        event_type: 'login_failure',
        description: 'event for another user',
      };
      const req = {
        user: { sub: 'caller-1', tenant_id: 'tenant-1' },
      } as any;
      await controller.logEvent(dto as any, req);
      expect(mockSecurityService.assertUserInTenant).not.toHaveBeenCalled();
      expect(mockSecurityService.logSecurityEvent).toHaveBeenCalledWith(
        expect.objectContaining({ user_id: 'caller-1' }),
      );
    });

    it('surfaces a failed durable audit write to the producer', async () => {
      const storageFailure = new Error('audit store unavailable');
      mockSecurityService.logSecurityEvent.mockRejectedValueOnce(
        storageFailure,
      );
      const dto = {
        user_id: 'cross-tenant-user',
        event_type: 'login_failure',
        description: 'forged attribution',
      };
      const req = {
        user: { sub: 'caller-1', tenant_id: 'tenant-1' },
      } as any;
      await expect(controller.logEvent(dto as any, req)).rejects.toBe(
        storageFailure,
      );
    });

    it('should NOT call assertUserInTenant when user_id equals the caller sub', async () => {
      mockSecurityService.logSecurityEvent.mockResolvedValue({ id: 'e-6' });
      const dto = {
        user_id: 'caller-1',
        event_type: 'login_failure',
        description: 'self event with explicit id',
      };
      const req = {
        user: { sub: 'caller-1', tenant_id: 'tenant-1' },
      } as any;
      await controller.logEvent(dto as any, req);
      expect(mockSecurityService.assertUserInTenant).not.toHaveBeenCalled();
      expect(mockSecurityService.logSecurityEvent).toHaveBeenCalled();
    });

    it('should NOT call assertUserInTenant when user_id is omitted', async () => {
      mockSecurityService.logSecurityEvent.mockResolvedValue({ id: 'e-7' });
      const dto = {
        event_type: 'login_failure',
        description: 'self event no id',
      };
      const req = {
        user: { sub: 'caller-1', tenant_id: 'tenant-1' },
      } as any;
      await controller.logEvent(dto as any, req);
      expect(mockSecurityService.assertUserInTenant).not.toHaveBeenCalled();
    });

    it('should default severity to medium when not provided', async () => {
      mockSecurityService.logSecurityEvent.mockResolvedValue({ id: 'e-2' });
      const dto = {
        user_id: 'user-1',
        event_type: 'password_change',
        description: 'Changed password',
        ip_address: '1.2.3.4',
      };
      const req = {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
      } as any;
      await controller.logEvent(dto as any, req);
      expect(mockSecurityService.logSecurityEvent).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'medium' }),
      );
    });
  });

  // ========== MFA ==========

  describe('getMfaStatus', () => {
    it('should return MFA status for a user', async () => {
      const status = { enabled: true, method: 'totp' };
      mockSecurityService.getMFAStatus.mockResolvedValue(status);
      const result = await controller.getMfaStatus('user-1');
      expect(result).toEqual(status);
      expect(mockSecurityService.getMFAStatus).toHaveBeenCalledWith('user-1');
    });
  });

  describe('enableMfa', () => {
    it('should enable MFA and persist + return backup codes', async () => {
      mockSecurityService.enableMFA.mockResolvedValue(undefined);
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
      const result = await controller.enableMfa(
        'user-1',
        { method: 'totp' } as any,
        req,
      );
      expect(result).toHaveProperty('secret');
      expect(result).toHaveProperty('qrCode');
      expect(result).toHaveProperty('backupCodes');
      expect(result.backupCodes).toHaveLength(10);
      expect(result).toHaveProperty('message');
      expect(mockSecurityService.enableMFA).toHaveBeenCalledWith(
        'user-1',
        'totp',
        expect.any(String),
      );
      // Codes are persisted (hashed) via the backup-codes service, scoped to tenant.
      expect(mockBackupCodesService.regenerate).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
    });

    it('should default method to totp', async () => {
      mockSecurityService.enableMFA.mockResolvedValue(undefined);
      const req = requestFor({ sub: 'user-1', tenant_id: 'tenant-1' });
      await controller.enableMfa('user-1', new EnableMfaDto(), req);
      expect(mockSecurityService.enableMFA).toHaveBeenCalledWith(
        'user-1',
        'totp',
        expect.any(String),
      );
      expect(mockBackupCodesService.regenerate).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
    });

    it('should refuse a missing tenant (403) before enabling MFA', async () => {
      const req = requestFor({ sub: 'user-1' });
      await expect(
        controller.enableMfa('user-1', new EnableMfaDto(), req),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSecurityService.enableMFA).not.toHaveBeenCalled();
    });
  });

  describe('verifyMfa', () => {
    it('should delegate verification to the backup-codes service', async () => {
      mockBackupCodesService.verifyMfa.mockResolvedValue({
        valid: true,
        method: 'totp',
      });
      const result = await controller.verifyMfa('user-1', {
        code: '123456',
      } as any);
      expect(result).toEqual({ valid: true, method: 'totp' });
      expect(mockBackupCodesService.verifyMfa).toHaveBeenCalledWith(
        'user-1',
        '123456',
      );
    });

    it('should surface a backup-code match with remaining count', async () => {
      mockBackupCodesService.verifyMfa.mockResolvedValue({
        valid: true,
        method: 'backup_code',
        backupCodesRemaining: 9,
      });
      const result = await controller.verifyMfa('user-1', {
        code: 'abcd1234',
      } as any);
      expect(result).toEqual({
        valid: true,
        method: 'backup_code',
        backupCodesRemaining: 9,
      });
    });

    it('should surface an invalid result', async () => {
      mockBackupCodesService.verifyMfa.mockResolvedValue({ valid: false });
      const result = await controller.verifyMfa('user-1', {
        code: 'nope',
      } as any);
      expect(result).toEqual({ valid: false });
    });
  });

  describe('regenerateBackupCodes', () => {
    it('should regenerate codes scoped to the tenant and return them', async () => {
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
      const result = await controller.regenerateBackupCodes('user-1', req);
      expect(result).toHaveProperty('backupCodes');
      expect(result.backupCodes).toHaveLength(10);
      expect(result).toHaveProperty('message');
      expect(mockBackupCodesService.regenerate).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
    });

    it('should refuse a missing tenant on the request (403)', async () => {
      const req = { user: { sub: 'user-1' } } as any;
      await expect(
        controller.regenerateBackupCodes('user-1', req),
      ).rejects.toThrow(ForbiddenException);
      expect(mockBackupCodesService.regenerate).not.toHaveBeenCalled();
    });
  });

  describe('disableMfa', () => {
    it('should disable MFA for a user', async () => {
      mockSecurityService.disableMFA.mockResolvedValue({ success: true });
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
      const result = await controller.disableMfa('user-1', req);
      expect(result).toEqual({ success: true });
      expect(mockSecurityService.disableMFA).toHaveBeenCalledWith('user-1');
    });
  });

  // ========== DEVICES ==========

  // getTrustedDevices moved to SecurityDevicesController (security-devices.controller.spec.ts)

  // ========== AUDIT LOGS ==========

  describe('getAuditLogs', () => {
    const req = { user: { tenant_id: 'tenant-1' } } as any;

    it('default limit 5, scoped to the caller tenant', async () => {
      mockSecurityService.fetchAuditLogs.mockResolvedValue({
        data: [],
        meta: {},
      });
      await controller.getAuditLogs(req);
      expect(mockSecurityService.fetchAuditLogs).toHaveBeenCalledWith(
        'tenant-1',
        {},
        undefined,
      );
    });

    it('should pass custom limit when provided', async () => {
      mockSecurityService.fetchAuditLogs.mockResolvedValue({
        data: [],
        meta: {},
      });
      await controller.getAuditLogs(req, { limit: 20 });
      expect(mockSecurityService.fetchAuditLogs).toHaveBeenCalledWith(
        'tenant-1',
        { limit: 20 },
        undefined,
      );
    });

    it('passes the stable cursor and severity predicate to the service', async () => {
      mockSecurityService.fetchAuditLogs.mockResolvedValue({
        data: [],
        meta: {},
      });
      await controller.getAuditLogs(req, {
        limit: 100,
        after: 'opaque-cursor',
        severity: 'critical',
      });
      expect(mockSecurityService.fetchAuditLogs).toHaveBeenCalledWith(
        'tenant-1',
        {
          limit: 100,
          after: 'opaque-cursor',
          severity: 'critical',
        },
        undefined,
      );
    });

    it('passes the unresolved-only queue filter to the service', async () => {
      mockSecurityService.fetchAuditLogs.mockResolvedValue({
        data: [],
        meta: {},
      });
      await controller.getAuditLogs(req, { limit: 100, resolved: false });
      expect(mockSecurityService.fetchAuditLogs).toHaveBeenCalledWith(
        'tenant-1',
        { limit: 100, resolved: false },
        undefined,
      );
    });

    it('should return audit log entries', async () => {
      const logs = [{ id: 'log-1', action: 'login' }];
      const page = {
        data: logs,
        meta: { total: 1, limit: 10, hasMore: false, nextCursor: null },
      };
      mockSecurityService.fetchAuditLogs.mockResolvedValue(page);
      const result = await controller.getAuditLogs(req, { limit: 10 });
      expect(result).toEqual(page);
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('terminateSession — falsy tenant/sub — refused with UnauthorizedException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.terminateSession, controller, [
          '00000000-0000-0000-0000-000000000001',
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
          },
        ]),
      UnauthorizedException,
    );
  });

  it('terminateMyOtherSessions — falsy tenant/sub — refused with UnauthorizedException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.terminateMyOtherSessions, controller, [
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
          {},
        ]),
      UnauthorizedException,
    );
  });

  it('terminateAllMySessions — falsy tenant/sub — refused with UnauthorizedException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.terminateAllMySessions, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
          },
        ]),
      UnauthorizedException,
    );
  });

  const serviceMockBags = (): Record<string, object> => ({
    mockSecurityService,
    mockBackupCodesService,
    mockSettingsService,
  });
  const mocksIn = (
    value: object,
    path: string,
    depth: number,
  ): [string, jest.Mock][] =>
    Object.entries(value).flatMap(([key, v]): [string, jest.Mock][] =>
      jest.isMockFunction(v)
        ? [[path + '.' + key, v]]
        : v && typeof v === 'object' && depth < 2
          ? mocksIn(v, path + '.' + key, depth + 1)
          : [],
    );
  const allServiceMocks = (): [string, jest.Mock][] =>
    Object.entries(serviceMockBags()).flatMap(([bag, value]) =>
      mocksIn(value, bag, 0),
    );
  const calledServiceMocks = (): { method: string; args: unknown[][] }[] =>
    allServiceMocks()
      .filter(([, m]) => m.mock.calls.length > 0)
      .map(([method, m]) => ({ method, args: m.mock.calls }));
  /** The malformed request is refused with `error` and no service (hence no Prisma call) runs. */
  async function expectRefusedBeforeAnyService(
    call: () => unknown,
    error: new (...args: never[]) => Error,
  ): Promise<void> {
    // An empty list would make the last line unable to fail.
    expect(allServiceMocks().length).toBeGreaterThan(0);
    allServiceMocks().forEach(([, m]) => m.mockClear());
    await expect(Promise.resolve().then(call)).rejects.toThrow(error);
    expect(calledServiceMocks()).toEqual([]);
  }
});

// ---------------------------------------------------------------------------
// Feature 80 FR-014 / US-80.4 (BP-BLUEPRINT-0430-AC-001, D4 anchor): the
// operator release-evidence handler reports a verified artifact digest only
// after a passing post-activation DEPLOYMENT verification of that artifact.
// OWNER-GRANT-001 is undecided, so the grant table is empty; the test grants
// the read capability to one principal through the capability module only.
jest.mock(
  '../common/capabilities/security-keys-supply-chain.capabilities',
  () => {
    const actual = jest.requireActual(
      '../common/capabilities/security-keys-supply-chain.capabilities',
    );
    return {
      ...actual,
      holdsSecurityKeysCapability: (
        principal: string | undefined,
        capability: string,
      ) =>
        principal === 'operator-1' &&
        capability === 'security.release_evidence.read',
    };
  },
);

const {
  SecurityKeysSupplyChainController,
} = require('../auth/security-keys-supply-chain.controller');
const {
  SecurityReleaseEvidenceService,
} = require('../auth/security-release-evidence.service');
const { DomainException } = require('../common/errors/domain.exception');

describe('SecurityController', () => {
  const TESTED = 'a'.repeat(64);
  const REBUILT = 'b'.repeat(64);
  const evidenceRow = (
    kind: string,
    result: string,
    minutesAgo: number,
    artifact_digest = TESTED,
  ) => ({
    artifact_digest,
    tree_hash: 'c'.repeat(40),
    catalogue_digest: 'd'.repeat(64),
    kind,
    result,
    population_count: 3,
    captured_at: new Date(Date.UTC(2026, 10, 12, 12, 0) - minutesAgo * 60_000),
  });
  const operator = {
    user: { sub: 'operator-1', tenant_id: 'platform-1' },
  } as any;

  async function handlerOver(rows: unknown[]) {
    const findMany = jest.fn().mockResolvedValue(rows);
    const evidence = new SecurityReleaseEvidenceService({
      release_evidence: { findMany },
    });
    const controller = new SecurityKeysSupplyChainController(
      {} as never,
      {} as never,
      evidence,
    );
    return { controller, findMany };
  }

  it('release evidence reports the verified artifact digest only after post-activation deployment verification', async () => {
    const preDeploy = [
      evidenceRow('SBOM', 'PASS', 3),
      evidenceRow('PROVENANCE', 'PASS', 4),
      evidenceRow('SCAN', 'PASS', 5),
    ];

    // Scanned, provenanced, SBOM'd, but never verified after activation:
    // the running artifact is unproven -> EVIDENCE_MISSING (503), no digest.
    let { controller, findMany } = await handlerOver(preDeploy);
    const missing = await controller
      .releaseEvidence(operator, { surface: 'backend' })
      .catch((e: unknown) => e);
    expect(missing).toBeInstanceOf(DomainException);
    expect((missing as { code: string }).code).toBe(
      'SECURITY.EVIDENCE.MISSING',
    );
    expect((missing as { getStatus(): number }).getStatus()).toBe(503);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { surface: 'backend' }, take: 100 }),
    );

    // Post-activation verification rejected the served artifact (a rebuilt or
    // wrong-branch artifact): reported, but with no verified digest.
    ({ controller } = await handlerOver([
      evidenceRow('DEPLOYMENT', 'FAIL', 1),
      ...preDeploy,
    ]));
    const rejected = await controller.releaseEvidence(operator, {
      surface: 'backend',
    });
    expect(rejected.verified_artifact_digest).toBeNull();
    expect(rejected.complete).toBe(false);

    // A passing DEPLOYMENT row for a DIFFERENT (rebuilt) artifact never
    // verifies the newest tested artifact.
    ({ controller } = await handlerOver([
      ...preDeploy,
      evidenceRow('DEPLOYMENT', 'PASS', 10, REBUILT),
    ]));
    await expect(
      controller.releaseEvidence(operator, { surface: 'backend' }),
    ).rejects.toBeInstanceOf(DomainException);

    // The exact tested artifact, verified after activation: digest reported.
    ({ controller } = await handlerOver([
      evidenceRow('DEPLOYMENT', 'PASS', 1),
      ...preDeploy,
    ]));
    const verified = await controller.releaseEvidence(operator, {
      surface: 'backend',
    });
    expect(verified.verified_artifact_digest).toBe(TESTED);
    expect(verified.complete).toBe(true);
    expect(verified.evidence.map((e: { kind: string }) => e.kind)).toContain(
      'DEPLOYMENT',
    );

    // Deny by default: a principal without the catalogue grant reads nothing.
    ({ controller, findMany } = await handlerOver([
      evidenceRow('DEPLOYMENT', 'PASS', 1),
    ]));
    await expect(
      controller.releaseEvidence(
        { user: { sub: 'tenant-admin', tenant_id: 't-1' } } as any,
        { surface: 'backend' },
      ),
    ).rejects.toBeInstanceOf(DomainException);
    expect(findMany).not.toHaveBeenCalled();
  });
});
