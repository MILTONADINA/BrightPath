import { Test } from '@nestjs/testing';
import { CeremonyBudgetStore } from '../auth/web-ceremonies/ceremony-budget.store';
import type { CeremonyFailureRows } from '../auth/web-ceremonies/ceremony-budget.store';
import type { WebCeremonyLimits } from '../auth/web-ceremonies/ceremony-limits.config';
import { ErrorCode } from '../common/errors/error-codes';
import { RateLimitService } from '../cache/rate-limit.service';
import { PrismaService } from '../prisma/prisma.service';
import { MFA_VERIFY_BUDGET, mfaVerifyBudget } from './mfa-verify-budget.helper';
import { SecurityMfaBackupCodesService } from './security-mfa-backup-codes.service';
import { SecurityMfaService } from './security-mfa.service';
import { verifyMfaSession } from './security-mfa-verify.helper';

// The one code the fake authenticator accepts. otplib is the real local
// verifier's only dependency on the secret; everything else is real code.
jest.mock('otplib', () => ({
  verify: jest.fn(async ({ token }: { token: string }) => ({
    valid: token === '424242',
  })),
}));
import * as otplib from 'otplib';

const CORRECT = '424242';
const VICTIM = '10000000-0000-4000-8000-000000000001';
const BYSTANDER = '10000000-0000-4000-8000-000000000002';
const NO_FACTOR = '10000000-0000-4000-8000-000000000003';
const START = Date.UTC(2026, 11, 4, 9, 0, 0);

/** The owner-approved BFF_VERIFICATION_* values (deploy/selfhost/.env.example). */
const LIMITS: WebCeremonyLimits = {
  recoveryLinkMs: 1800 * 1000,
  setupLinkMs: 259200 * 1000,
  issueLimit: 3,
  issueWindowMs: 3600 * 1000,
  claimAttempts: 3,
  verifyLimit: 3,
  verifyWindowMs: 900 * 1000,
};

interface Row {
  id: string;
  user_id: string;
  purpose: string;
  status: 'RESERVED' | 'FAILED';
  occurred_at: Date;
}

/** In-memory bff_ceremony_failures with the store's exact query semantics. */
function failureTable(rows: Row[]): CeremonyFailureRows {
  let seq = 0;
  return {
    create: async ({ data }) => {
      const id = `r${++seq}`;
      rows.push({ id, ...data });
      return { id };
    },
    count: async ({ where }) =>
      rows.filter(
        (r) =>
          r.user_id === where.user_id &&
          r.purpose === where.purpose &&
          r.occurred_at > where.occurred_at.gt,
      ).length,
    deleteMany: async ({ where }) => {
      const at = rows.findIndex(
        (r) => r.id === where.id && r.status === where.status,
      );
      if (at >= 0) rows.splice(at, 1);
      return { count: at >= 0 ? 1 : 0 };
    },
    updateMany: async ({ where, data }) => {
      const row = rows.find((r) => r.id === where.id);
      if (row) row.status = data.status;
      return { count: row ? 1 : 0 };
    },
  };
}

async function build(limits: WebCeremonyLimits | null = LIMITS) {
  const rows: Row[] = [];
  const clock = { now: START };
  const factor = { id: 'factor-v1', version: 1, secret: 'SECRET' };
  const mfa = {
    getMFAStatus: jest.fn(async (userId: string) => ({
      enabled: userId !== NO_FACTOR,
    })),
    getMFAChallengeFactor: jest.fn(async () => factor),
    markVerified: jest.fn(async () => ({
      factorId: factor.id,
      factorVersion: factor.version,
      verifiedAt: new Date(START),
    })),
  };
  // consume(): no backup code ever matches; remaining(): none left.
  const prisma = { $queryRaw: jest.fn(async () => []) };
  const store = new CeremonyBudgetStore(
    { bff_ceremony_failures: failureTable(rows) },
    limits,
  );
  // SEC-001 backup-code budget: always admits here; this spec proves SEC-018.
  const rateLimit = {
    check: jest
      .fn()
      .mockResolvedValue({ allowed: true, current: 1, remaining: 4 }),
  };
  const moduleRef = await Test.createTestingModule({
    providers: [
      SecurityMfaBackupCodesService,
      { provide: SecurityMfaService, useValue: mfa },
      { provide: PrismaService, useValue: prisma },
      { provide: RateLimitService, useValue: rateLimit },
      {
        provide: MFA_VERIFY_BUDGET,
        useValue: mfaVerifyBudget(store, () => clock.now),
      },
    ],
  }).compile();
  const service = moduleRef.get(SecurityMfaBackupCodesService);
  return { service, mfa, rows, clock };
}

/** A different session (and network address) for every guess. */
const sessionNo = (n: number) => ({ sub: VICTIM, sid: `session-${n}` });

const exhausted = { code: ErrorCode.AUTH_MFA_BUDGET_EXHAUSTED };

describe('SEC-018: the TOTP verifier has a per-principal attempt budget', () => {
  beforeEach(() => {
    jest.mocked(otplib.verify).mockClear();
    // SEC-001: backup-code checks need the HMAC key; a wrong TOTP code falls through to them.
    process.env.MFA_BACKUP_CODE_HMAC_KEY = 'k'.repeat(48);
  });
  afterEach(() => {
    delete process.env.MFA_BACKUP_CODE_HMAC_KEY;
  });

  it('refuses wrong codes for one principal across sessions past the limit, then refuses even the correct code', async () => {
    const t = await build();
    for (let n = 1; n <= LIMITS.verifyLimit; n++) {
      await expect(
        verifyMfaSession(
          t.service,
          undefined,
          VICTIM,
          `00000${n}`,
          sessionNo(n),
        ),
      ).resolves.toEqual({ valid: false });
    }
    await expect(
      verifyMfaSession(t.service, undefined, VICTIM, '000009', sessionNo(9)),
    ).rejects.toMatchObject(exhausted);
    // The correct code is refused too: it is never checked, never verified.
    jest.mocked(otplib.verify).mockClear();
    await expect(t.service.verifyMfa(VICTIM, CORRECT)).rejects.toMatchObject(
      exhausted,
    );
    expect(otplib.verify).not.toHaveBeenCalled();
    expect(t.mfa.markVerified).not.toHaveBeenCalled();
    // Only the three counted failures remain; refusals spend nothing more.
    expect(t.rows.map((r) => r.status)).toEqual(['FAILED', 'FAILED', 'FAILED']);
  });

  it('accepts the correct code again once the window has passed', async () => {
    const t = await build();
    for (let n = 1; n <= LIMITS.verifyLimit; n++) {
      await t.service.verifyMfa(VICTIM, '000000');
    }
    t.clock.now = START + LIMITS.verifyWindowMs - 1;
    await expect(t.service.verifyMfa(VICTIM, CORRECT)).rejects.toMatchObject(
      exhausted,
    );
    t.clock.now = START + LIMITS.verifyWindowMs;
    await expect(t.service.verifyMfa(VICTIM, CORRECT)).resolves.toMatchObject({
      valid: true,
      method: 'totp',
    });
  });

  it('is per principal: another user keeps their own budget', async () => {
    const t = await build();
    for (let n = 0; n <= LIMITS.verifyLimit; n++) {
      await t.service.verifyMfa(VICTIM, '000000').catch(() => undefined);
    }
    await expect(
      t.service.verifyMfa(BYSTANDER, CORRECT),
    ).resolves.toMatchObject({ valid: true });
  });

  it('a successful verification spends no budget', async () => {
    const t = await build();
    for (let n = 0; n < LIMITS.verifyLimit + 2; n++) {
      await expect(t.service.verifyMfa(VICTIM, CORRECT)).resolves.toMatchObject(
        { valid: true },
      );
    }
    expect(t.rows).toEqual([]);
  });

  it('does not reveal whether a factor exists: the same refusal, before any factor lookup', async () => {
    const t = await build();
    for (let n = 0; n < LIMITS.verifyLimit; n++) {
      await t.service.verifyMfa(NO_FACTOR, '000000');
      await t.service.verifyMfa(VICTIM, '000000');
    }
    t.mfa.getMFAStatus.mockClear();
    const noFactor = t.service.verifyMfa(NO_FACTOR, CORRECT);
    const enrolled = t.service.verifyMfa(VICTIM, CORRECT);
    await expect(noFactor).rejects.toMatchObject(exhausted);
    await expect(enrolled).rejects.toMatchObject(exhausted);
    await expect(noFactor).rejects.toEqual(await enrolled.catch((e) => e));
    expect(t.mfa.getMFAStatus).not.toHaveBeenCalled();
  });

  it('fails closed with the generic unavailable error when the budget is unconfigured', async () => {
    const t = await build(null);
    await expect(t.service.verifyMfa(VICTIM, CORRECT)).rejects.toMatchObject({
      code: ErrorCode.AUTH_CEREMONY_UNAVAILABLE,
    });
    expect(otplib.verify).not.toHaveBeenCalled();
  });
});
