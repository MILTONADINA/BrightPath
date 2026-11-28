import { ErrorCode } from '../common/errors/error-codes';
import { CEREMONY_LIMITS } from '../auth/web-ceremonies/ceremony-catalogue';
import { PrismaService } from '../prisma/prisma.service';
import {
  AuthAbuseBudgetService,
  type BudgetCharge,
} from './auth-abuse-budget.service';
import {
  APPROVED_ENV,
  MemoryCeremonyStore,
  SandboxProvider,
} from './auth-ceremonies.fixtures.spec-helper';
import { loadCeremonyConfig } from './ceremony-lifetimes.config';
import { RecoveryCompletionService } from './recovery-completion.service';
import { RecoveryService } from './recovery.service';

/**
 * Feature 05 FR-013 (BP-IDENTITY-RECOVERY-001, AUTH-CEREMONY-LIFETIMES,
 * OWNER-IDENTITY-001): release-1 ceremony values are the approved profile
 * values only (recovery link 1800 s, setup link 259200 s, 3 issuances per
 * account and purpose per 3600 s, 3 claim attempts, 3 verifications per
 * 900 s); they are configuration, never code defaults.
 *
 * Every sentence holds for the auth-ceremonies recovery/setup path, driven
 * here through the real RecoveryService and RecoveryCompletionService (only
 * the budget counters, artifact store, provider and database are faked). It
 * does not hold for the BFF web-ceremony path: its link store and budget store
 * read the same five numbers from the frozen code constant CEREMONY_LIMITS.
 * Moving those to configuration changes ceremony behaviour (an unconfigured
 * deployment would refuse links), which this job may not do, so the row stays
 * NOT_PROVEN.
 */
const NOT_PROVEN =
  'NOT_PROVEN (the BFF web-ceremony link and budget stores read all five values from the code constant CEREMONY_LIMITS in backend/src/auth/web-ceremonies/ceremony-catalogue.ts, not configuration; moving them is a ceremony behaviour change outside this job)';

const CTX = { origin: 'https://portal.example', source: '203.0.113.7' };
const USER = '00000000-0000-4000-8000-000000000013';
const MAILBOX = 'staff@school.example';

/** Counts every charge durably, exactly as the store does, and records it. */
class RecordingBudgets extends AuthAbuseBudgetService {
  readonly charges: BudgetCharge[] = [];
  private readonly counts = new Map<string, number>();

  constructor() {
    super(Object.create(PrismaService.prototype) as PrismaService);
  }

  override charge(
    _config: unknown,
    charges: readonly BudgetCharge[],
  ): Promise<boolean> {
    let allowed = true;
    for (const ch of charges) {
      this.charges.push(ch);
      const key = `${ch.scope}|${ch.subject}`;
      const n = (this.counts.get(key) ?? 0) + 1;
      this.counts.set(key, n);
      if (n > ch.limit) allowed = false;
    }
    return Promise.resolve(allowed);
  }
}

function services(env: Record<string, string>) {
  const config = loadCeremonyConfig(env);
  const budgets = new RecordingBudgets();
  const store = new MemoryCeremonyStore();
  const attempts: number[] = [];
  const realAttempt = store.attempt.bind(store);
  store.attempt = (i) => {
    attempts.push(i.attemptLimit);
    return realAttempt(i);
  };
  const prisma = Object.assign(
    Object.create(PrismaService.prototype) as PrismaService,
    { public_users: { findFirst: () => Promise.resolve({ id: USER }) } },
  );
  const notifier = { send: () => Promise.resolve(true) };
  return {
    budgets,
    store,
    attempts,
    recovery: new RecoveryService(
      prisma,
      budgets,
      store.asStore(),
      config,
      notifier,
    ),
    completion: new RecoveryCompletionService(
      prisma,
      budgets,
      store.asStore(),
      config,
      new SandboxProvider(),
    ),
  };
}

const accountCharges = (b: RecordingBudgets, purpose: string) =>
  b.charges.filter((c) => c.scope === `${purpose}:account`);

describe('feature 05 FR-013: release-1 ceremony values are configuration', () => {
  it(`BP-IDENTITY-RECOVERY-001 FR-013 ${NOT_PROVEN}: the auth-ceremonies recovery and setup path applies exactly the configured lifetimes, issuance budget per account and purpose, claim attempts and verification budget`, async () => {
    const s = services(APPROVED_ENV);

    // 3 recovery issuances per account per 3600 s; the 4th is refused.
    for (let i = 0; i < 3; i++) await s.recovery.request(MAILBOX, CTX);
    await expect(s.recovery.request(MAILBOX, CTX)).rejects.toMatchObject({
      code: ErrorCode.AUTH_CEREMONY_BUDGET_EXHAUSTED,
    });
    expect(
      accountCharges(s.budgets, 'recovery').map((c) => [
        c.limit,
        c.windowSeconds,
      ]),
    ).toEqual(Array(4).fill([3, 3600]));

    // The budget is per purpose: the setup purpose has its own 3 per 3600 s.
    for (let i = 0; i < 3; i++) await s.recovery.issueSetup(USER, MAILBOX, CTX);
    await expect(
      s.recovery.issueSetup(USER, MAILBOX, CTX),
    ).rejects.toMatchObject({ code: ErrorCode.AUTH_CEREMONY_BUDGET_EXHAUSTED });
    expect(
      accountCharges(s.budgets, 'setup').map((c) => [c.limit, c.windowSeconds]),
    ).toEqual(Array(4).fill([3, 3600]));

    // Recovery link 1800 s, setup link 259200 s (the 72 h invitation expiry).
    const lifetimes = s.store.rows.map((r) => [r.purpose, r.expires]);
    expect(lifetimes.filter(([p]) => p === 'recovery')).toEqual(
      Array(3).fill(['recovery', 1800 * 1000]),
    );
    expect(lifetimes.filter(([p]) => p === 'setup')).toEqual(
      Array(3).fill(['setup', 259200 * 1000]),
    );
    expect(259200).toBe(72 * 3600);

    // 3 verifications per 900 s and 3 claim attempts per artifact.
    await expect(
      s.completion.complete(
        'recovery',
        { token: 'unknown', new_password: 'x', intent_id: 'i1' },
        CTX,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.AUTH_CEREMONY_REFUSED });
    const verify = s.budgets.charges.find(
      (c) => c.scope === 'recovery:verify-token',
    );
    expect([verify?.limit, verify?.windowSeconds]).toEqual([3, 900]);
    expect(s.attempts).toEqual([3]);

    // Configuration, not a code default: other configured values are applied
    // as given, and an empty environment leaves the ceremony unavailable.
    const other = services({
      ...APPROVED_ENV,
      AUTH_RECOVERY_LINK_TTL_SECONDS: '600',
      AUTH_CEREMONY_ISSUANCE_LIMIT: '2',
      AUTH_CEREMONY_ISSUANCE_WINDOW_SECONDS: '1200',
      AUTH_CEREMONY_CLAIM_ATTEMPTS: '5',
      AUTH_CEREMONY_VERIFICATION_LIMIT: '4',
      AUTH_CEREMONY_VERIFICATION_WINDOW_SECONDS: '300',
    });
    await other.recovery.request(MAILBOX, CTX);
    await other.completion
      .complete(
        'recovery',
        { token: 'unknown', new_password: 'x', intent_id: 'i2' },
        CTX,
      )
      .catch(() => undefined);
    expect(other.store.rows[0].expires).toBe(600 * 1000);
    const otherAccount = accountCharges(other.budgets, 'recovery')[0];
    expect([otherAccount.limit, otherAccount.windowSeconds]).toEqual([2, 1200]);
    const otherVerify = other.budgets.charges.find(
      (c) => c.scope === 'recovery:verify-token',
    );
    expect([otherVerify?.limit, otherVerify?.windowSeconds]).toEqual([4, 300]);
    expect(other.attempts).toEqual([5]);
    await expect(
      services({}).recovery.request(MAILBOX, CTX),
    ).rejects.toMatchObject({ code: ErrorCode.AUTH_CEREMONY_UNAVAILABLE });

    // The reason for NOT_PROVEN: the BFF web-ceremony path carries the same
    // five values as frozen code constants (equal to the profile, not weaker).
    expect(Object.isFrozen(CEREMONY_LIMITS)).toBe(true);
    expect({
      recoveryLinkMs: CEREMONY_LIMITS.recoveryLinkMs,
      setupLinkMs: CEREMONY_LIMITS.setupLinkMs,
      issueLimit: CEREMONY_LIMITS.issueLimit,
      issueWindowMs: CEREMONY_LIMITS.issueWindowMs,
      claimAttempts: CEREMONY_LIMITS.claimAttempts,
      verifyLimit: CEREMONY_LIMITS.verifyLimit,
      verifyWindowMs: CEREMONY_LIMITS.verifyWindowMs,
    }).toEqual({
      recoveryLinkMs: 1800 * 1000,
      setupLinkMs: 259200 * 1000,
      issueLimit: 3,
      issueWindowMs: 3600 * 1000,
      claimAttempts: 3,
      verifyLimit: 3,
      verifyWindowMs: 900 * 1000,
    });
  });
});
