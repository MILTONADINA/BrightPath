import { Security2faService } from './security-2fa.service';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityMfaService } from './security-mfa.service';
import { SecurityMfaBackupCodesService } from './security-mfa-backup-codes.service';

jest.mock('otplib', () => ({
  generateSecret: jest.fn(() => 'SECRET123'),
}));

describe('Security2faService', () => {
  let service: Security2faService;
  const profileFind = jest.fn();
  const mfaFindFirst = jest.fn();
  const prisma = {
    profiles: { findUnique: profileFind },
    user_mfa: { findFirst: mfaFindFirst },
    user_sessions: {
      findFirst: jest.fn().mockResolvedValue(null),
      update: jest.fn(),
      create: jest.fn(),
    },
  } as unknown as PrismaService;
  const mfa = {
    enableMFA: jest.fn(),
  } as unknown as SecurityMfaService;
  const backupCodes = {
    regenerate: jest.fn(),
    verifyMfa: jest.fn(),
  } as unknown as SecurityMfaBackupCodesService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new Security2faService(prisma, mfa, backupCodes);
  });

  describe('status', () => {
    it('returns null when no userId is supplied', async () => {
      expect(await service.status('')).toBeNull();
      expect(mfaFindFirst).not.toHaveBeenCalled();
    });

    it('returns null when the caller has no enrollment', async () => {
      mfaFindFirst.mockResolvedValue(null);
      expect(await service.status('u-1')).toBeNull();
      expect(mfaFindFirst).toHaveBeenCalledWith({
        where: { user_id: 'u-1' },
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          user_id: true,
          is_enabled: true,
          method: true,
          verified_at: true,
          created_at: true,
          updated_at: true,
        },
      });
    });

    it('maps an enabled + verified enrollment', async () => {
      const created = new Date('2026-02-01');
      const updated = new Date('2026-02-02');
      mfaFindFirst.mockResolvedValue({
        id: 'mfa-1',
        user_id: 'u-1',
        is_enabled: true,
        method: 'totp-tagged-from-db',
        verified_at: new Date('2026-02-03'),
        created_at: created,
        updated_at: updated,
      });
      expect(await service.status('u-1')).toEqual({
        id: 'mfa-1',
        user_id: 'u-1',
        enabled: true,
        method: 'totp-tagged-from-db',
        verified: true,
        created_at: created,
        updated_at: updated,
      });
    });

    it('maps a disabled, unverified enrollment with null dates', async () => {
      mfaFindFirst.mockResolvedValue({
        id: 'mfa-2',
        user_id: 'u-1',
        is_enabled: false,
        method: 'totp',
        verified_at: null,
        created_at: null,
        updated_at: null,
      });
      expect(await service.status('u-1')).toEqual({
        id: 'mfa-2',
        user_id: 'u-1',
        enabled: false,
        method: 'totp',
        verified: false,
        created_at: null,
        updated_at: null,
      });
    });
  });

  describe('enable', () => {
    it('generates a secret, enables MFA, and returns codes + status', async () => {
      const created = new Date('2026-01-01');
      (mfa.enableMFA as jest.Mock).mockResolvedValue({
        id: 'mfa-1',
        created_at: created,
      });
      profileFind.mockResolvedValue({ tenant_id: 't-1' });
      (backupCodes.regenerate as jest.Mock).mockResolvedValue(['a1', 'b2']);

      const result = await service.enable('u-1');

      expect(mfa.enableMFA).toHaveBeenCalledWith('u-1', 'totp', 'SECRET123');
      expect(backupCodes.regenerate).toHaveBeenCalledWith('u-1', 't-1');
      expect(result).toEqual({
        id: 'mfa-1',
        user_id: 'u-1',
        enabled: true,
        secret: 'SECRET123',
        backup_codes: ['a1', 'b2'],
        created_at: created,
      });
    });

    it('passes undefined tenant when the caller has no profile tenant', async () => {
      (mfa.enableMFA as jest.Mock).mockResolvedValue({
        id: 'mfa-1',
        created_at: null,
      });
      profileFind.mockResolvedValue(null);
      (backupCodes.regenerate as jest.Mock).mockResolvedValue([]);
      const result = await service.enable('u-1');
      expect(backupCodes.regenerate).toHaveBeenCalledWith('u-1', undefined);
      expect(result.created_at).toBeNull();
    });
  });

  describe('verify', () => {
    it('returns { valid } from the backup-code service result', async () => {
      (backupCodes.verifyMfa as jest.Mock).mockResolvedValue({
        valid: true,
        method: 'totp',
      });
      expect(await service.verify('u-1', '123456')).toEqual({ valid: true });
      expect(backupCodes.verifyMfa).toHaveBeenCalledWith('u-1', '123456');
    });

    it('returns { valid: false } when the code is rejected', async () => {
      (backupCodes.verifyMfa as jest.Mock).mockResolvedValue({ valid: false });
      expect(await service.verify('u-1', 'bad')).toEqual({ valid: false });
    });

    it('binds a valid self-service challenge to the current session', async () => {
      (backupCodes.verifyMfa as jest.Mock).mockResolvedValue({
        valid: true,
        factorProof: {
          factorId: 'factor-session',
          factorVersion: 6,
          verifiedAt: new Date('2026-08-01T00:00:00.000Z'),
        },
      });
      await service.verify('u-1', '123456', {
        sub: 'u-1',
        tenant_id: 't-1',
        sessionId: 'session-1',
        exp: 1_900_000_000,
      });
      expect((prisma as any).user_sessions.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          user_id: 'u-1',
          tenant_id: 't-1',
          session_token: 'session-1',
          device_info: expect.objectContaining({
            mfa_factor_id: 'factor-session',
            mfa_factor_version: 6,
          }),
        }),
      });
    });
  });

  describe('regenerateBackupCodes', () => {
    it('resolves the tenant and returns fresh codes', async () => {
      profileFind.mockResolvedValue({ tenant_id: 't-1' });
      (backupCodes.regenerate as jest.Mock).mockResolvedValue(['x1', 'y2']);
      expect(await service.regenerateBackupCodes('u-1')).toEqual({
        codes: ['x1', 'y2'],
      });
      expect(backupCodes.regenerate).toHaveBeenCalledWith('u-1', 't-1');
    });
  });
});
