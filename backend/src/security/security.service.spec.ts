import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { SecurityService } from './security.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SecurityService', () => {
  let service: SecurityService;
  let prisma: any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecurityService,
        {
          provide: PrismaService,
          useValue: {
            user_sessions: {
              findMany: jest.fn(),
              findFirst: jest.fn(),
              update: jest.fn(),
              updateMany: jest.fn(),
            },
            security_audit_events: {
              findMany: jest.fn(),
              create: jest.fn(),
            },
            user_mfa: {
              findFirst: jest.fn(),
              create: jest.fn(),
              update: jest.fn(),
              updateMany: jest.fn(),
            },
            trusted_devices: {
              findMany: jest.fn(),
              findFirst: jest.fn(),
              create: jest.fn(),
              delete: jest.fn(),
            },
            login_attempts: {
              findMany: jest.fn(),
              create: jest.fn(),
            },
            backup_codes: {
              findFirst: jest.fn(),
              create: jest.fn(),
              update: jest.fn(),
              updateMany: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get<SecurityService>(SecurityService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('executeFetchUserSessions', () => {
    it('should return active sessions for a user', async () => {
      const mockSessions = [{ id: 's1', user_id: 'u1', is_active: true }];
      prisma.user_sessions.findMany.mockResolvedValue(mockSessions);

      const result = await service.executeFetchUserSessions('u1');

      expect(result).toEqual(mockSessions);
      expect(prisma.user_sessions.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'u1', is_active: true },
        }),
      );
    });
  });

  describe('executeTerminateSession', () => {
    it('should terminate session by id with user verification', async () => {
      prisma.user_sessions.findFirst.mockResolvedValue({ id: 's1', user_id: 'u1' });
      prisma.user_sessions.update.mockResolvedValue({ id: 's1', is_active: false });

      await service.executeTerminateSession('s1', 'u1');

      expect(prisma.user_sessions.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 's1', user_id: 'u1' },
        }),
      );
      expect(prisma.user_sessions.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 's1' },
          data: expect.objectContaining({ is_active: false }),
        }),
      );
    });

    it('should throw NotFoundException when session not found for user', async () => {
      prisma.user_sessions.findFirst.mockResolvedValue(null);

      await expect(service.executeTerminateSession('s1', 'u1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getMFAStatus', () => {
    it('should return enabled when MFA exists', async () => {
      prisma.user_mfa.findFirst.mockResolvedValue({ method: 'totp', is_enabled: true });

      const result = await service.getMFAStatus('u1');

      expect(result.enabled).toBe(true);
      expect(result.method).toBe('totp');
    });

    it('should return disabled when no MFA', async () => {
      prisma.user_mfa.findFirst.mockResolvedValue(null);

      const result = await service.getMFAStatus('u1');

      expect(result.enabled).toBe(false);
    });
  });

  describe('verifyBackupCode', () => {
    it('should return true for valid unused code', async () => {
      prisma.backup_codes.findFirst.mockResolvedValue({ id: 'bc1', is_used: false });
      prisma.backup_codes.update.mockResolvedValue({ id: 'bc1', is_used: true });

      const result = await service.verifyBackupCode('u1', 'test-code');

      expect(result).toBe(true);
      expect(prisma.backup_codes.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { is_used: true } }),
      );
    });

    it('should return false for invalid code', async () => {
      prisma.backup_codes.findFirst.mockResolvedValue(null);

      const result = await service.verifyBackupCode('u1', 'wrong-code');

      expect(result).toBe(false);
    });
  });

  describe('fetchSecurityEvents', () => {
    it('should return events ordered by most recent', async () => {
      const mockEvents = [{ id: 'e1', event_type: 'login' }];
      prisma.security_audit_events.findMany.mockResolvedValue(mockEvents);

      const result = await service.fetchSecurityEvents('u1');

      expect(result).toEqual(mockEvents);
      expect(prisma.security_audit_events.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'u1' },
          orderBy: { created_at: 'desc' },
        }),
      );
    });
  });

  // ============================================
  // recordLoginAttempt
  // ============================================
  describe('recordLoginAttempt', () => {
    it('should create a login attempt record on success', async () => {
      prisma.login_attempts.create.mockResolvedValue({ id: 'la1' });

      await service.recordLoginAttempt('u1', '192.168.1.1', true);

      expect(prisma.login_attempts.create).toHaveBeenCalledWith({
        data: {
          user_id: 'u1',
          ip_address: '192.168.1.1',
          success: true,
        },
      });
    });

    it('should create a login attempt record on failure', async () => {
      prisma.login_attempts.create.mockResolvedValue({ id: 'la2' });

      await service.recordLoginAttempt('u1', '10.0.0.1', false);

      expect(prisma.login_attempts.create).toHaveBeenCalledWith({
        data: {
          user_id: 'u1',
          ip_address: '10.0.0.1',
          success: false,
        },
      });
    });

    it('should swallow errors and log them instead of throwing', async () => {
      prisma.login_attempts.create.mockRejectedValue(new Error('DB down'));
      const loggerSpy = jest.spyOn((service as any).logger, 'error').mockImplementation();

      await expect(service.recordLoginAttempt('u1', '1.1.1.1', false)).resolves.toBeUndefined();

      expect(loggerSpy).toHaveBeenCalledWith('recordLoginAttempt failed', 'DB down');
      loggerSpy.mockRestore();
    });
  });

  // ============================================
  // checkAndLockAccount
  // ============================================
  describe('checkAndLockAccount', () => {
    beforeEach(() => {
      // Add missing mock for profiles
      prisma.profiles = {
        findUnique: jest.fn(),
        update: jest.fn(),
      } as any;
    });

    it('should return { locked: true } when account is already locked and not eligible for auto-unlock', async () => {
      const recentLock = new Date(); // locked just now
      prisma.profiles.findUnique.mockResolvedValue({ status: 'locked', updated_at: recentLock });

      const result = await service.checkAndLockAccount('u1', '1.1.1.1');

      expect(result).toEqual({ locked: true });
    });

    it('should auto-unlock account after AUTO_UNLOCK_MINUTES and return { locked: false }', async () => {
      const oldLock = new Date(Date.now() - 31 * 60 * 1000); // locked 31 min ago (> 30 min threshold)
      prisma.profiles.findUnique.mockResolvedValue({ status: 'locked', updated_at: oldLock });
      prisma.profiles.update.mockResolvedValue({});

      const result = await service.checkAndLockAccount('u1', '1.1.1.1');

      expect(result).toEqual({ locked: false });
      expect(prisma.profiles.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'u1' },
          data: expect.objectContaining({ status: 'active' }),
        }),
      );
    });

    it('should return { locked: false } when failed attempts are below threshold', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ status: 'active', updated_at: new Date() });
      prisma.login_attempts.count = jest.fn().mockResolvedValue(3); // below 5

      const result = await service.checkAndLockAccount('u1', '1.1.1.1');

      expect(result).toEqual({ locked: false });
    });

    it('should lock account when failed attempts reach threshold', async () => {
      prisma.profiles.findUnique
        .mockResolvedValueOnce({ status: 'active', updated_at: new Date() })
        .mockResolvedValueOnce({ tenant_id: 'tenant-1' }); // for security event
      prisma.login_attempts.count = jest.fn().mockResolvedValue(5);
      prisma.profiles.update.mockResolvedValue({});
      prisma.security_audit_events.create.mockResolvedValue({ id: 'se1' });
      prisma.user_sessions.updateMany.mockResolvedValue({ count: 2 });
      const warnSpy = jest.spyOn((service as any).logger, 'warn').mockImplementation();
      const errorSpy = jest.spyOn((service as any).logger, 'error').mockImplementation();

      const result = await service.checkAndLockAccount('u1', '10.0.0.5');

      expect(result).toEqual({ locked: true });
      expect(prisma.profiles.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'locked' }),
        }),
      );
      // Should log security event
      expect(prisma.security_audit_events.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          event_type: 'account_locked',
          severity: 'high',
          user_id: 'u1',
        }),
      });
      // Should terminate all sessions
      expect(prisma.user_sessions.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ user_id: 'u1', is_active: true }),
        }),
      );

      warnSpy.mockRestore();
      errorSpy.mockRestore();
    });

    it('should return { locked: false } and log error on unexpected exception', async () => {
      prisma.profiles.findUnique.mockRejectedValue(new Error('DB error'));
      const loggerSpy = jest.spyOn((service as any).logger, 'error').mockImplementation();

      const result = await service.checkAndLockAccount('u1', '1.1.1.1');

      expect(result).toEqual({ locked: false });
      expect(loggerSpy).toHaveBeenCalledWith('checkAndLockAccount failed', 'DB error');
      loggerSpy.mockRestore();
    });

    it('should use fallback tenant_id when profile has no tenant_id during lock', async () => {
      prisma.profiles.findUnique
        .mockResolvedValueOnce({ status: 'active', updated_at: new Date() })
        .mockResolvedValueOnce({ tenant_id: null }); // no tenant
      prisma.login_attempts.count = jest.fn().mockResolvedValue(6);
      prisma.profiles.update.mockResolvedValue({});
      prisma.security_audit_events.create.mockResolvedValue({ id: 'se2' });
      prisma.user_sessions.updateMany.mockResolvedValue({ count: 0 });
      jest.spyOn((service as any).logger, 'warn').mockImplementation();
      jest.spyOn((service as any).logger, 'error').mockImplementation();

      await service.checkAndLockAccount('u1', '1.1.1.1');

      expect(prisma.security_audit_events.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: '00000000-0000-0000-0000-000000000000',
        }),
      });
    });
  });

  // ============================================
  // adminUnlockAccount
  // ============================================
  describe('adminUnlockAccount', () => {
    beforeEach(() => {
      prisma.profiles = {
        findUnique: jest.fn(),
        update: jest.fn(),
      } as any;
    });

    it('should unlock account and log security event', async () => {
      prisma.profiles.update.mockResolvedValue({});
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      prisma.security_audit_events.create.mockResolvedValue({ id: 'se3' });

      const result = await service.adminUnlockAccount('u1', 'admin-1');

      expect(result).toEqual({ success: true });
      expect(prisma.profiles.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'u1' },
          data: expect.objectContaining({ status: 'active' }),
        }),
      );
      expect(prisma.security_audit_events.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          event_type: 'account_unlocked',
          severity: 'medium',
          user_id: 'u1',
          description: expect.stringContaining('admin-1'),
        }),
      });
    });

    it('should return { success: false } on error', async () => {
      prisma.profiles.update.mockRejectedValue(new Error('DB error'));
      const loggerSpy = jest.spyOn((service as any).logger, 'error').mockImplementation();

      const result = await service.adminUnlockAccount('u1', 'admin-1');

      expect(result).toEqual({ success: false });
      expect(loggerSpy).toHaveBeenCalledWith('adminUnlockAccount failed', 'DB error');
      loggerSpy.mockRestore();
    });

    it('should use fallback tenant_id when profile has no tenant', async () => {
      prisma.profiles.update.mockResolvedValue({});
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      prisma.security_audit_events.create.mockResolvedValue({ id: 'se4' });

      await service.adminUnlockAccount('u1', 'admin-1');

      expect(prisma.security_audit_events.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: '00000000-0000-0000-0000-000000000000',
        }),
      });
    });
  });

  // ============================================
  // terminateAllSessions
  // ============================================
  describe('terminateAllSessions', () => {
    it('should deactivate all active sessions for a user', async () => {
      prisma.user_sessions.updateMany.mockResolvedValue({ count: 3 });

      const result = await service.terminateAllSessions('u1');

      expect(result).toEqual({ count: 3 });
      expect(prisma.user_sessions.updateMany).toHaveBeenCalledWith({
        where: { user_id: 'u1', is_active: true },
        data: expect.objectContaining({ is_active: false }),
      });
    });

    it('should handle case where user has no active sessions', async () => {
      prisma.user_sessions.updateMany.mockResolvedValue({ count: 0 });

      const result = await service.terminateAllSessions('u1');

      expect(result).toEqual({ count: 0 });
    });
  });

  // ============================================
  // executeTerminateAllOtherSessions (terminateAllOtherSessions)
  // ============================================
  describe('executeTerminateAllOtherSessions', () => {
    it('should deactivate all sessions except the current one', async () => {
      prisma.user_sessions.updateMany.mockResolvedValue({ count: 2 });

      const result = await service.executeTerminateAllOtherSessions('u1', 'current-session');

      expect(result).toEqual({ count: 2 });
      expect(prisma.user_sessions.updateMany).toHaveBeenCalledWith({
        where: {
          user_id: 'u1',
          id: { not: 'current-session' },
          is_active: true,
        },
        data: expect.objectContaining({ is_active: false }),
      });
    });
  });

  // ============================================
  // logSecurityEvent (alert logging for high severity)
  // ============================================
  describe('logSecurityEvent', () => {
    it('should create a security event and return it', async () => {
      const eventData = {
        tenant_id: 'tenant-1',
        user_id: 'u1',
        event_type: 'login_success',
        severity: 'low',
      };
      const created = { id: 'se1', ...eventData };
      prisma.security_audit_events.create.mockResolvedValue(created);

      const result = await service.logSecurityEvent(eventData as any);

      expect(result).toEqual(created);
      expect(prisma.security_audit_events.create).toHaveBeenCalledWith({ data: eventData });
    });

    it('should log error alert for high severity events', async () => {
      const eventData = {
        tenant_id: 'tenant-1',
        user_id: 'u1',
        event_type: 'brute_force_detected',
        description: 'Multiple failed logins',
        severity: 'high',
        ip_address: '10.0.0.1',
      };
      prisma.security_audit_events.create.mockResolvedValue({ id: 'se2', ...eventData });
      const errorSpy = jest.spyOn((service as any).logger, 'error').mockImplementation();

      await service.logSecurityEvent(eventData as any);

      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('[SECURITY ALERT]'),
      );
      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('brute_force_detected'),
      );
      errorSpy.mockRestore();
    });

    it('should log error alert for critical severity events', async () => {
      const eventData = {
        tenant_id: 'tenant-1',
        user_id: 'u1',
        event_type: 'data_breach',
        severity: 'critical',
      };
      prisma.security_audit_events.create.mockResolvedValue({ id: 'se3', ...eventData });
      const errorSpy = jest.spyOn((service as any).logger, 'error').mockImplementation();

      await service.logSecurityEvent(eventData as any);

      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('[SECURITY ALERT]'),
      );
      errorSpy.mockRestore();
    });

    it('should NOT log error alert for low/medium severity events', async () => {
      const eventData = {
        tenant_id: 'tenant-1',
        user_id: 'u1',
        event_type: 'password_changed',
        severity: 'medium',
      };
      prisma.security_audit_events.create.mockResolvedValue({ id: 'se4', ...eventData });
      const errorSpy = jest.spyOn((service as any).logger, 'error').mockImplementation();

      await service.logSecurityEvent(eventData as any);

      expect(errorSpy).not.toHaveBeenCalled();
      errorSpy.mockRestore();
    });

    it('should handle missing optional fields in alert message', async () => {
      const eventData = {
        tenant_id: 'tenant-1',
        event_type: 'unknown_attack',
        severity: 'high',
        // no user_id, description, ip_address
      };
      prisma.security_audit_events.create.mockResolvedValue({ id: 'se5', ...eventData });
      const errorSpy = jest.spyOn((service as any).logger, 'error').mockImplementation();

      await service.logSecurityEvent(eventData as any);

      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('unknown'),
      );
      errorSpy.mockRestore();
    });
  });
});
