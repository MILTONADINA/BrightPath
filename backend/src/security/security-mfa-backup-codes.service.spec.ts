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
  // Transactional tx handle handed to the $transaction callback. regenerate()
  // must run its invalidate-UPDATE + insert through THIS, not the bare client,
  // so a mid-batch failure rolls the invalidation back.
  const txExecuteRaw = jest.fn();
  const transaction = jest.fn(
    async (cb: (tx: { $executeRaw: jest.Mock }) => unknown) =>
      cb({ $executeRaw: txExecuteRaw }),
  );
  const prisma = {
    $executeRaw: executeRaw,
    $queryRaw: queryRaw,
    $transaction: transaction,
  } as unknown as PrismaService;

  const mfa = {
    getMFAStatus: jest.fn(),
    getMFAChallengeFactor: jest.fn(),
    markVerified: jest.fn().mockResolvedValue({
      factorId: 'factor-v1',
      factorVersion: 1,
      verifiedAt: new Date('2026-08-01T00:00:00.000Z'),
    }),
  } as unknown as SecurityMfaService;

  const factor = {
    id: 'factor-v1',
    version: 1,
    secret: 'SECRET',
    secretEncrypted: 'cipher-v1',
    verifiedAt: null,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    executeRaw.mockResolvedValue(1);
    txExecuteRaw.mockResolvedValue(1);
    transaction.mockImplementation(
      async (cb: (tx: { $executeRaw: jest.Mock }) => unknown) =>
        cb({ $executeRaw: txExecuteRaw }),
    );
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
    });

    it('runs invalidate + insert inside a SINGLE $transaction (atomic)', async () => {
      const codes = await service.regenerate('u1', 't1');

      // Exactly one transaction wraps the whole regeneration.
      expect(transaction).toHaveBeenCalledTimes(1);
      // The bare (non-tx) client is never used for the writes.
      expect(executeRaw).not.toHaveBeenCalled();
      // Inside the tx: user lock, invalidate UPDATE, then one multi-row INSERT.
      expect(txExecuteRaw).toHaveBeenCalledTimes(3);

      const lockSql = txExecuteRaw.mock.calls[0][0];
      const updateSql = txExecuteRaw.mock.calls[1][0];
      const insertSql = txExecuteRaw.mock.calls[2][0];
      expect(lockSql.sql).toMatch(/pg_advisory_xact_lock/);
      expect(lockSql.values).toContain('mfa-backup:u1');
      expect(updateSql.sql).toMatch(/UPDATE public\.mfa_backup_codes/);
      expect(insertSql.sql).toMatch(/INSERT INTO public\.mfa_backup_codes/);
      // Single multi-row INSERT carries one hash per fresh code.
      const insertValues: string[] = insertSql.values ?? [];
      codes.forEach((c) => expect(insertValues).toContain(sha256(c)));
    });

    it('rolls back invalidation when the insert fails mid-transaction', async () => {
      // First tx write (invalidate) succeeds, the insert throws. Because both
      // run inside $transaction, the failure must propagate (the DB rolls the
      // invalidation back) and NO codes are returned to the caller.
      txExecuteRaw
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(1)
        .mockRejectedValueOnce(new Error('insert boom'));

      await expect(service.regenerate('u1', 't1')).rejects.toThrow(
        'insert boom',
      );
      // The error surfaced from within the transaction callback.
      expect(transaction).toHaveBeenCalledTimes(1);
    });

    it('works when tenantId is omitted (null tenant)', async () => {
      const codes = await service.regenerate('u1');
      expect(codes).toHaveLength(10);
      expect(transaction).toHaveBeenCalledTimes(1);
      expect(txExecuteRaw).toHaveBeenCalledTimes(3);
    });

    it('returns PLAINTEXT codes, never the stored hash', async () => {
      const codes = await service.regenerate('u1', 't1');
      codes.forEach((c) => {
        // a sha256 hex digest is 64 chars; plaintext codes are 8 chars
        expect(c.length).toBe(8);
        expect(c).not.toBe(sha256(c));
      });
    });

    it('uses a distinct per-user lock before invalidating either batch', async () => {
      await service.regenerate('user-lock-alpha', 't1');
      const alpha = txExecuteRaw.mock.calls[0][0];
      txExecuteRaw.mockClear();
      await service.regenerate('user-lock-beta', 't1');
      const beta = txExecuteRaw.mock.calls[0][0];

      expect(alpha.sql).toMatch(/pg_advisory_xact_lock/);
      expect(beta.sql).toMatch(/pg_advisory_xact_lock/);
      expect(alpha.values).toContain('mfa-backup:user-lock-alpha');
      expect(beta.values).toContain('mfa-backup:user-lock-beta');
      expect(alpha.values).not.toEqual(beta.values);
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

  // ===== status =====
  describe('status', () => {
    it('returns total + used counts from a single aggregate query', async () => {
      queryRaw.mockResolvedValue([{ total: 10, used: 3 }]);
      expect(await service.status('u1')).toEqual({ total: 10, used: 3 });
      expect(queryRaw).toHaveBeenCalledTimes(1);
    });

    it('coerces bigint counts and defaults to zeros with no row', async () => {
      queryRaw.mockResolvedValueOnce([{ total: BigInt(5), used: BigInt(1) }]);
      expect(await service.status('u1')).toEqual({ total: 5, used: 1 });
      queryRaw.mockResolvedValueOnce([]);
      expect(await service.status('u1')).toEqual({ total: 0, used: 0 });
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
      (mfa.getMFAChallengeFactor as jest.Mock).mockResolvedValue(null);
      const r = await service.verifyMfa('u1', '123456');
      expect(r).toEqual({ valid: false, message: 'MFA secret not found' });
    });

    it('accepts a valid TOTP code (method=totp), never touching backup codes', async () => {
      (mfa.getMFAStatus as jest.Mock).mockResolvedValue({ enabled: true });
      (mfa.getMFAChallengeFactor as jest.Mock).mockResolvedValue(factor);
      // verify() resolves a VerifyResult object, NOT a boolean.
      (otplib.verify as jest.Mock).mockResolvedValue({
        valid: true,
        delta: 0,
        epoch: 0,
        timeStep: 0,
      });

      const r = await service.verifyMfa('u1', '123456');
      expect(r).toEqual({
        valid: true,
        method: 'totp',
        factorProof: {
          factorId: 'factor-v1',
          factorVersion: 1,
          verifiedAt: new Date('2026-08-01T00:00:00.000Z'),
        },
      });
      // A valid TOTP code stamps the enrollment verified (status flips to active).
      expect(mfa.markVerified).toHaveBeenCalledWith('u1', factor);
      // Backup-code path not consulted on TOTP success.
      expect(queryRaw).not.toHaveBeenCalled();
    });

    it('falls back to a backup code when TOTP fails, returning remaining count', async () => {
      (mfa.getMFAStatus as jest.Mock).mockResolvedValue({ enabled: true });
      (mfa.getMFAChallengeFactor as jest.Mock).mockResolvedValue(factor);
      (otplib.verify as jest.Mock).mockResolvedValue({ valid: false });
      // 1st queryRaw = consume (returns a row), 2nd = remaining count.
      queryRaw
        .mockResolvedValueOnce([{ id: 'bc-1' }])
        .mockResolvedValueOnce([{ count: 9 }]);

      const r = await service.verifyMfa('u1', 'abcd1234');
      expect(r).toEqual({
        valid: true,
        method: 'backup_code',
        factorProof: expect.objectContaining({
          factorId: 'factor-v1',
          factorVersion: 1,
        }),
        backupCodesRemaining: 9,
      });
    });

    it('does NOT treat an invalid { valid: false } result as a TOTP pass (2FA bypass regression)', async () => {
      (mfa.getMFAStatus as jest.Mock).mockResolvedValue({ enabled: true });
      (mfa.getMFAChallengeFactor as jest.Mock).mockResolvedValue(factor);
      // verify() returns a truthy object even on failure; reading `.valid` is
      // mandatory or every forged code would pass and fully bypass 2FA.
      (otplib.verify as jest.Mock).mockResolvedValue({ valid: false });
      queryRaw.mockResolvedValueOnce([]); // consume: no matching backup code

      const r = await service.verifyMfa('u1', '000000');
      expect(r).toEqual({ valid: false });
      expect(r.method).toBeUndefined();
      expect(mfa.markVerified).not.toHaveBeenCalled();
    });

    it('rejects when both TOTP and backup code fail', async () => {
      (mfa.getMFAStatus as jest.Mock).mockResolvedValue({ enabled: true });
      (mfa.getMFAChallengeFactor as jest.Mock).mockResolvedValue(factor);
      (otplib.verify as jest.Mock).mockResolvedValue({ valid: false });
      queryRaw.mockResolvedValueOnce([]); // consume: no match

      const r = await service.verifyMfa('u1', 'badcode0');
      expect(r).toEqual({ valid: false });
    });

    it('enforces single-use: a consumed backup code cannot be reused', async () => {
      (mfa.getMFAStatus as jest.Mock).mockResolvedValue({ enabled: true });
      (mfa.getMFAChallengeFactor as jest.Mock).mockResolvedValue(factor);
      (otplib.verify as jest.Mock).mockResolvedValue({ valid: false });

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

  it('rejects a valid old TOTP when the factor version rotated before CAS', async () => {
    (mfa.getMFAStatus as jest.Mock).mockResolvedValue({ enabled: true });
    (mfa.getMFAChallengeFactor as jest.Mock).mockResolvedValue(factor);
    (otplib.verify as jest.Mock).mockResolvedValue({ valid: true });
    (mfa.markVerified as jest.Mock).mockResolvedValueOnce(null);

    await expect(service.verifyMfa('u1', '123456')).resolves.toEqual({
      valid: false,
      message: 'MFA factor changed; try again',
    });
    expect(mfa.markVerified).toHaveBeenCalledWith('u1', factor);
    expect(queryRaw).not.toHaveBeenCalled();
  });
});
