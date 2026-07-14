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
  const prisma = {
    profiles: { findUnique: profileFind },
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
