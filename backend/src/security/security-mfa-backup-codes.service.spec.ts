import { Test } from '@nestjs/testing';
import { backupCodeDigest } from './mfa-backup-code-digest.helper';
import { RateLimitService } from '../cache/rate-limit.service';
import { MFA_VERIFY_BUDGET } from './mfa-verify-budget.helper';
import { SecurityMfaBackupCodesService } from './security-mfa-backup-codes.service';
import { SecurityMfaService } from './security-mfa.service';
import { PrismaService } from '../prisma/prisma.service';

// otplib is dynamically imported inside verifyMfa.
jest.mock('otplib', () => ({
  verify: jest.fn(),
}));
import * as otplib from 'otplib';

const KEY_ENV = 'MFA_BACKUP_CODE_HMAC_KEY';
const KEY_SAVED = process.env[KEY_ENV];
// Canonical 80-bit code in the issued format.
const GOOD = 'ABCD-EFGH-JKMN-PQRS';
const rateLimit = {
  check: jest
    .fn()
    .mockResolvedValue({ allowed: true, current: 1, remaining: 4 }),
};

describe('SecurityMfaBackupCodesService', () => {
  afterAll(() => {
    if (KEY_SAVED === undefined) delete process.env[KEY_ENV];
    else process.env[KEY_ENV] = KEY_SAVED;
  });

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
  };

  const mfa = {
    getMFAStatus: jest.fn(),
    getMFAChallengeFactor: jest.fn(),
    markVerified: jest.fn().mockResolvedValue({
      factorId: 'factor-v1',
      factorVersion: 1,
      verifiedAt: new Date('2026-08-01T00:00:00.000Z'),
    }),
  };

  const factor = {
    id: 'factor-v1',
    version: 1,
    secret: 'SECRET',
    secretEncrypted: 'cipher-v1',
    verifiedAt: null,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    executeRaw.mockResolvedValue(1);
    txExecuteRaw.mockResolvedValue(1);
    transaction.mockImplementation(
      async (cb: (tx: { $executeRaw: jest.Mock }) => unknown) =>
        cb({ $executeRaw: txExecuteRaw }),
    );
    process.env[KEY_ENV] = 'k'.repeat(48);
    (rateLimit.check as jest.Mock).mockResolvedValue({
      allowed: true,
      current: 1,
      remaining: 4,
    });
    // Resolved through Nest so the three doubles need no cast.
    const moduleRef = await Test.createTestingModule({
      providers: [
        SecurityMfaBackupCodesService,
        { provide: PrismaService, useValue: prisma },
        { provide: SecurityMfaService, useValue: mfa },
        { provide: RateLimitService, useValue: rateLimit },
        // SEC-018 budget: always admits here; proven in sec-018-totp-attempt-budget.spec.ts.
        {
          provide: MFA_VERIFY_BUDGET,
          useValue: {
            reserve: async () => 'reservation',
            release: async () => undefined,
            fail: async () => undefined,
          },
        },
      ],
    }).compile();
    service = moduleRef.get(SecurityMfaBackupCodesService);
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  // ===== regenerate (persist-on-enable) =====
  describe('regenerate', () => {
    it('invalidates existing codes then persists 10 fresh hashed codes', async () => {
      const codes = await service.regenerate('u1', 't1');

      expect(codes).toHaveLength(SecurityMfaBackupCodesService.CODE_COUNT);
      codes.forEach((c) =>
        expect(c).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/),
      );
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
      codes.forEach((c) =>
        expect(insertValues).toContain(backupCodeDigest('u1', c)),
      );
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
      expect(codes).toHaveLength(10);
      codes.forEach((c) => {
        // plaintext is 16 symbols plus 3 hyphens; the stored form is prefixed
        expect(c.length).toBe(19);
        expect(c).not.toBe(backupCodeDigest('u1', c));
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
    const rowFor = (id: string, code = GOOD) => ({
      id,
      code_hash: backupCodeDigest('u1', code),
    });

    it('returns true and consumes when a matching unused code is found', async () => {
      queryRaw
        .mockResolvedValueOnce([rowFor('bc-1')])
        .mockResolvedValueOnce([{ id: 'bc-1' }]);
      await expect(service.consume('u1', GOOD)).resolves.toBe(true);
      expect(queryRaw).toHaveBeenCalledTimes(2);
      const claim = queryRaw.mock.calls[1][0];
      expect(claim.sql).toMatch(/used_at IS NULL/);
      expect(claim.values).toEqual(expect.arrayContaining(['bc-1', 'u1']));
    });

    it('returns false when no unused code matches', async () => {
      queryRaw.mockResolvedValueOnce([rowFor('bc-1', 'ZZZZ-ZZZZ-ZZZZ-ZZZZ')]);
      await expect(service.consume('u1', GOOD)).resolves.toBe(false);
      expect(queryRaw).toHaveBeenCalledTimes(1);
    });

    it('returns false when a concurrent request claimed the row first', async () => {
      queryRaw
        .mockResolvedValueOnce([rowFor('bc-1')])
        .mockResolvedValueOnce([]);
      await expect(service.consume('u1', GOOD)).resolves.toBe(false);
    });

    it('is case-insensitive and ignores spaces and hyphens', async () => {
      queryRaw
        .mockResolvedValueOnce([rowFor('bc-1')])
        .mockResolvedValueOnce([{ id: 'bc-1' }]);
      await expect(
        service.consume('u1', '  abcd efgh jkmn pqrs  '),
      ).resolves.toBe(true);
    });

    it('never reads the database for a malformed (legacy-shaped) code', async () => {
      await expect(service.consume('u1', 'deadbeef')).resolves.toBe(false);
      expect(queryRaw).not.toHaveBeenCalled();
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
        .mockResolvedValueOnce([
          { id: 'bc-1', code_hash: backupCodeDigest('u1', GOOD) },
        ])
        .mockResolvedValueOnce([{ id: 'bc-1' }])
        .mockResolvedValueOnce([{ count: 9 }]);

      const r = await service.verifyMfa('u1', GOOD);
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
      queryRaw.mockResolvedValue([]); // no matching backup code, no legacy rows

      const r = await service.verifyMfa('u1', '000000');
      expect(r).toEqual({ valid: false });
      expect(r.method).toBeUndefined();
      expect(mfa.markVerified).not.toHaveBeenCalled();
    });

    it('rejects when both TOTP and backup code fail', async () => {
      (mfa.getMFAStatus as jest.Mock).mockResolvedValue({ enabled: true });
      (mfa.getMFAChallengeFactor as jest.Mock).mockResolvedValue(factor);
      (otplib.verify as jest.Mock).mockResolvedValue({ valid: false });
      queryRaw.mockResolvedValue([]); // no match, no legacy rows

      const r = await service.verifyMfa('u1', 'ZZZZ-ZZZZ-ZZZZ-ZZZZ');
      expect(r).toEqual({ valid: false });
    });

    it('enforces single-use: a consumed backup code cannot be reused', async () => {
      (mfa.getMFAStatus as jest.Mock).mockResolvedValue({ enabled: true });
      (mfa.getMFAChallengeFactor as jest.Mock).mockResolvedValue(factor);
      (otplib.verify as jest.Mock).mockResolvedValue({ valid: false });

      // First use: select, claim, then remaining count.
      queryRaw
        .mockResolvedValueOnce([
          { id: 'bc-1', code_hash: backupCodeDigest('u1', GOOD) },
        ])
        .mockResolvedValueOnce([{ id: 'bc-1' }])
        .mockResolvedValueOnce([{ count: 9 }]);
      const first = await service.verifyMfa('u1', GOOD);
      expect(first.valid).toBe(true);

      // Second use of the SAME code: the row is now used_at IS NOT NULL, so the
      // atomic UPDATE ... WHERE used_at IS NULL matches nothing.
      queryRaw.mockResolvedValue([]);
      const second = await service.verifyMfa('u1', GOOD);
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
