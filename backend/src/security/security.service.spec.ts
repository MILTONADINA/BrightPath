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
});
