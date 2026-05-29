import { createHash } from 'crypto';
import { SecurityMfaBackupCodesService } from './security-mfa-backup-codes.service';
import { SecurityMfaService } from './security-mfa.service';
import { PrismaService } from '../prisma/prisma.service';

// otplib is dynamically imported inside verifyMfa.
jest.mock('otplib', () => ({
  verify: jest.fn(),
}));
import * as otplib from 'otplib';

const sha256 = (code: string) =>
  createHash('sha256').update(code.trim().toLowerCase()).digest('hex');

describe('SecurityMfaBackupCodesService', () => {
  let service: SecurityMfaBackupCodesService;
  const executeRaw = jest.fn();
  const queryRaw = jest.fn();
  const prisma = {
    $executeRaw: executeRaw,
    $queryRaw: queryRaw,
  } as unknown as PrismaService;

  const mfa = {
    getMFAStatus: jest.fn(),
    getMFASecret: jest.fn(),
  } as unknown as SecurityMfaService;

  beforeEach(() => {
    jest.clearAllMocks();
    executeRaw.mockResolvedValue(1);
    service = new SecurityMfaBackupCodesService(prisma, mfa);
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  // ===== regenerate (persist-on-enable) =====
  describe('regenerate', () => {
    it('invalidates existing codes then persists 10 fresh hashed codes', async () => {
      const codes = await service.regenerate('u1', 't1');

      expect(codes).toHaveLength(SecurityMfaBackupCodesService.CODE_COUNT);
      codes.forEach((c) => expect(c).toMatch(/^[0-9a-f]{8}$/));
      // unique plaintext codes
      expect(new Set(codes).size).toBe(codes.length);

      // 1 UPDATE (invalidate) + 10 INSERTs.
      expect(executeRaw).toHaveBeenCalledTimes(1 + codes.length);
    });

    it('works when tenantId is omitted (null tenant)', async () => {
      const codes = await service.regenerate('u1');
      expect(codes).toHaveLength(10);
      expect(executeRaw).toHaveBeenCalledTimes(11);
    });

    it('returns PLAINTEXT codes, never the stored hash', async () => {
      const codes = await service.regenerate('u1', 't1');
      codes.forEach((c) => {
        // a sha256 hex digest is 64 chars; plaintext codes are 8 chars
        expect(c.length).toBe(8);
        expect(c).not.toBe(sha256(c));
      });
    });
  });

  // ===== consume (single-use verification) =====
  describe('consume', () => {
    it('returns true and consumes when a matching unused code is found', async () => {
      queryRaw.mockResolvedValue([{ id: 'bc-1' }]);
      const ok = await service.consume('u1', 'ABCD1234');
      expect(ok).toBe(true);
      expect(queryRaw).toHaveBeenCalledTimes(1);
    });

    it('returns false when no unused code matches', async () => {
      queryRaw.mockResolvedValue([]);
      const ok = await service.consume('u1', 'wrong');
      expect(ok).toBe(false);
    });

    it('is case-insensitive and trims whitespace before hashing', async () => {
      queryRaw.mockResolvedValue([{ id: 'bc-1' }]);
      await service.consume('u1', '  ABcd1234  ');
      // The bound hash parameter must equal the canonicalised hash.
      const sql = queryRaw.mock.calls[0][0];
      const boundValues: string[] = sql.values ?? [];
      expect(boundValues).toContain(sha256('abcd1234'));
    });
  });

  // ===== remaining =====
  describe('remaining', () => {
    it('returns the count of unused codes', async () => {
      queryRaw.mockResolvedValue([{ count: 7 }]);
      expect(await service.remaining('u1')).toBe(7);
    });

    it('coerces a bigint count and defaults to 0 with no rows', async () => {
      queryRaw.mockResolvedValueOnce([{ count: BigInt(3) }]);
      expect(await service.remaining('u1')).toBe(3);
      queryRaw.mockResolvedValueOnce([]);
      expect(await service.remaining('u1')).toBe(0);
    });
  });

  // ===== verifyMfa orchestration =====
  describe('verifyMfa', () => {
    it('returns not-enabled when MFA is off', async () => {
      (mfa.getMFAStatus as jest.Mock).mockResolvedValue({ enabled: false });
      const r = await service.verifyMfa('u1', '123456');
      expect(r).toEqual({
        valid: false,
        message: 'MFA not enabled for this user',
      });
    });

    it('returns secret-not-found when enabled but no secret', async () => {
      (mfa.getMFAStatus as jest.Mock).mockResolvedValue({ enabled: true });
      (mfa.getMFASecret as jest.Mock).mockResolvedValue(null);
      const r = await service.verifyMfa('u1', '123456');
      expect(r).toEqual({ valid: false, message: 'MFA secret not found' });
    });

    it('accepts a valid TOTP code (method=totp), never touching backup codes', async () => {
      (mfa.getMFAStatus as jest.Mock).mockResolvedValue({ enabled: true });
      (mfa.getMFASecret as jest.Mock).mockResolvedValue('SECRET');
      (otplib.verify as jest.Mock).mockResolvedValue(true);

      const r = await service.verifyMfa('u1', '123456');
      expect(r).toEqual({ valid: true, method: 'totp' });
      // Backup-code path not consulted on TOTP success.
      expect(queryRaw).not.toHaveBeenCalled();
    });

    it('falls back to a backup code when TOTP fails, returning remaining count', async () => {
      (mfa.getMFAStatus as jest.Mock).mockResolvedValue({ enabled: true });
      (mfa.getMFASecret as jest.Mock).mockResolvedValue('SECRET');
      (otplib.verify as jest.Mock).mockResolvedValue(false);
      // 1st queryRaw = consume (returns a row), 2nd = remaining count.
      queryRaw
        .mockResolvedValueOnce([{ id: 'bc-1' }])
        .mockResolvedValueOnce([{ count: 9 }]);

      const r = await service.verifyMfa('u1', 'abcd1234');
      expect(r).toEqual({
        valid: true,
        method: 'backup_code',
        backupCodesRemaining: 9,
      });
    });

    it('rejects when both TOTP and backup code fail', async () => {
      (mfa.getMFAStatus as jest.Mock).mockResolvedValue({ enabled: true });
      (mfa.getMFASecret as jest.Mock).mockResolvedValue('SECRET');
      (otplib.verify as jest.Mock).mockResolvedValue(false);
      queryRaw.mockResolvedValueOnce([]); // consume: no match

      const r = await service.verifyMfa('u1', 'badcode0');
      expect(r).toEqual({ valid: false });
    });

    it('enforces single-use: a consumed backup code cannot be reused', async () => {
      (mfa.getMFAStatus as jest.Mock).mockResolvedValue({ enabled: true });
      (mfa.getMFASecret as jest.Mock).mockResolvedValue('SECRET');
      (otplib.verify as jest.Mock).mockResolvedValue(false);

      // First use: consume matches, then remaining count.
      queryRaw
        .mockResolvedValueOnce([{ id: 'bc-1' }])
        .mockResolvedValueOnce([{ count: 9 }]);
      const first = await service.verifyMfa('u1', 'abcd1234');
      expect(first.valid).toBe(true);

      // Second use of the SAME code: the row is now used_at IS NOT NULL, so the
      // atomic UPDATE ... WHERE used_at IS NULL matches nothing.
      queryRaw.mockResolvedValueOnce([]);
      const second = await service.verifyMfa('u1', 'abcd1234');
      expect(second).toEqual({ valid: false });
    });
  });
});
