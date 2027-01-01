import { ErrorCode } from '../common/errors/error-codes';
import { CEREMONY_LIMITS } from '../auth/web-ceremonies/ceremony-catalogue';
import { CeremonyBudgetStore } from '../auth/web-ceremonies/ceremony-budget.store';
import { createCeremonyToken } from '../auth/web-ceremonies/ceremony-digest.helper';
import {
  WebCeremonyConfigError,
  loadWebCeremonyLimits,
} from '../auth/web-ceremonies/ceremony-limits.config';
import { createWebCeremoniesRuntime } from '../auth/web-ceremonies/web-ceremonies.runtime';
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
 * Both ceremony paths are driven through their real code: the auth-ceremonies
 * RecoveryService and RecoveryCompletionService (budget counters, artifact
 * store, provider and database faked), and the BFF web-ceremony runtime built
 * by createWebCeremoniesRuntime from the environment, whose CeremonyLinkStore
 * and CeremonyBudgetStore read the values from ceremony-limits.config.ts
 * (only Prisma is faked). The variable names are those of the owner decision
 * AUTH-CEREMONY-LIFETIMES (OWNER_DECISIONS_2026-10-07.md).
 */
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
    { public_users: { findMany: () => Promise.resolve([{ id: USER }]) } },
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

// CTO-LOGIN-BUDGET-001 (changed expectation): the configured per-account
// allowance is the strict (account, source) budget, scope `<purpose>:pair`;
// `<purpose>:account` is now the looser all-sources ceiling above it.
const accountCharges = (b: RecordingBudgets, purpose: string) =>
  b.charges.filter((c) => c.scope === `${purpose}:pair`);

/** AUTH-CEREMONY-LIFETIMES values as the deployment configures them. */
const BFF_APPROVED_ENV: Record<string, string> = {
  BFF_RECOVERY_LINK_SECONDS: '1800',
  BFF_INVITATION_EXPIRY_SECONDS: '259200',
  BFF_SETUP_LINK_SECONDS: '259200',
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '3',
  BFF_VERIFICATION_WINDOW_SECONDS: '900',
};
const BFF_OTHER_ENV: Record<string, string> = {
  // Non-default values inside the ceilings (the database's CHECK ceilings:
  // recovery at most 1800 s, at most 3 claim attempts).
  BFF_RECOVERY_LINK_SECONDS: '900',
  BFF_INVITATION_EXPIRY_SECONDS: '259200',
  BFF_SETUP_LINK_SECONDS: '7200',
  BFF_CEREMONY_ISSUE_LIMIT: '2',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '1200',
  BFF_CEREMONY_CLAIM_ATTEMPTS: '2',
  BFF_VERIFICATION_LIMIT: '4',
  // Within AUTH-CEREMONY-LIFETIMES: never above 5 failures per 15 minutes.
  BFF_VERIFICATION_WINDOW_SECONDS: '1800',
};
const NOW = 1_800_000_000_000;
const PORTAL = 'https://portal.example.test';
const key = (byte: number) => Buffer.alloc(32, byte).toString('base64url');

function bffSwitches(): Record<string, string> {
  return {
    BFF_WEB_SESSION_ENABLED: 'true',
    BFF_CEREMONIES_ENABLED: 'true',
    BFF_PORTAL_ORIGIN: PORTAL,
    BFF_SESSION_ACTIVE_KEY_ID: 'v1',
    BFF_SESSION_KEYS: 'v1',
    BFF_HANDLE_KEY_V1: key(1),
    BFF_ENCRYPTION_KEY_V1: key(2),
    BFF_IDLE_TIMEOUT_SECONDS: '1800',
    BFF_ABSOLUTE_TIMEOUT_SECONDS: '43200',
  };
}

/** The BFF runtime over a Prisma double that records every link query. */
function bffRuntime(limitsEnv: Record<string, string>, recentIssues = 0) {
  const links = {
    count: jest.fn().mockResolvedValue(recentIssues),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    findMany: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockResolvedValue({ id: 'link-1' }),
    findUnique: jest.fn(),
  };
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(0),
    bff_ceremony_links: links,
  };
  const prisma = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: USER }]),
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    bff_ceremony_links: links,
    // FR-032: an empty return list, so the configured origin passes.
    redirect_allowlist: { findMany: jest.fn().mockResolvedValue([]) },
    redirect_allowlist_version_publications: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    redirect_allowlist_origin_endings: {
      findMany: jest.fn().mockResolvedValue([]),
    },
  };
  const runtime = createWebCeremoniesRuntime(
    { ...bffSwitches(), ...limitsEnv },
    { policy: { name: 'policy' } } as never,
    prisma as never,
  );
  return { runtime: runtime!, links, prisma };
}

/** Issue one recovery and one setup link; return [purpose, lifetime ms]. */
async function bffIssued(limitsEnv: Record<string, string>) {
  const b = bffRuntime(limitsEnv);
  await b.runtime.recovery.startRecovery(MAILBOX);
  await b.runtime.recovery.issueSetupLink(USER);
  await new Promise((resolve) => setImmediate(resolve));
  const window = b.links.count.mock.calls.map(
    (c: [{ where: { created_at: { gte: Date } } }]) =>
      NOW - c[0].where.created_at.gte.getTime(),
  );
  const lifetimes = b.links.create.mock.calls.map(
    (
      c: [{ data: { purpose: string; expires_at: Date; created_at: Date } }],
    ) => [
      c[0].data.purpose,
      c[0].data.expires_at.getTime() - c[0].data.created_at.getTime(),
    ],
  );
  return { window, lifetimes };
}

/** The issue budget: with recentIssues already in the window, is a link made? */
async function bffIssuesAt(limitsEnv: Record<string, string>, recent: number) {
  const b = bffRuntime(limitsEnv, recent);
  await b.runtime.recovery.issueSetupLink(USER);
  return b.links.create.mock.calls.length;
}

/** Claim attempts: exercise the configured exhaustion boundary, not SQL shape. */
async function bffClaimBound(limitsEnv: Record<string, string>) {
  const b = bffRuntime(limitsEnv);
  for (let attempts = 0; attempts <= 5; attempts += 1) {
    b.links.findUnique.mockResolvedValue({
      id: 'link-1',
      user_id: USER,
      purpose: 'RECOVERY',
      origin: PORTAL,
      consumed_at: null,
      invalidated_at: null,
      expires_at: new Date(NOW + 60_000),
      claim_attempts: attempts,
      claim_intent_id: null,
      claim_lease_until: null,
      completed_intent_id: null,
    });
    const result = await b.runtime.recovery['deps'].links.claim(
      'PASSWORD_RECOVERY',
      createCeremonyToken(),
      PORTAL,
      'i1',
      NOW,
    );
    if (result.outcome === 'INVALID') {
      expect(result.reason).toBe('CLAIMS_EXHAUSTED');
      return attempts;
    }
    expect(result).toMatchObject({
      outcome: 'CLAIMED',
      generation: attempts + 1,
    });
  }
  throw new Error('Configured claim limit was not enforced');
}

/** Verification budget: [window ms, highest admitted count]. */
async function bffVerifyBudget(limitsEnv: Record<string, string>) {
  const failures = {
    create: jest.fn().mockResolvedValue({ id: 'r1' }),
    count: jest.fn(),
    deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const store = new CeremonyBudgetStore(
    { bff_ceremony_failures: failures } as never,
    loadWebCeremonyLimits(limitsEnv),
  );
  let admitted = 0;
  for (let n = 1; n <= 10; n++) {
    failures.count.mockResolvedValueOnce(n);
    const ok = await store
      .reserve(USER, 'MFA_ENROLL', NOW)
      .then(() => true)
      .catch(() => false);
    if (ok) admitted = n;
  }
  const where = failures.count.mock.calls[0][0] as {
    where: { occurred_at: { gt: Date } };
  };
  return [NOW - where.where.occurred_at.gt.getTime(), admitted];
}

describe('feature 05 FR-013: release-1 ceremony values are configuration', () => {
  beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it('BP-IDENTITY-RECOVERY-001 FR-013: the auth-ceremonies and BFF web-ceremony recovery and setup paths apply exactly the configured link lifetimes, issuance budget per account and purpose, claim attempts and verification budget, with no code default', async () => {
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
      AUTH_CEREMONY_CLAIM_ATTEMPTS: '2',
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
    expect(other.attempts).toEqual([2]);
    await expect(
      services({}).recovery.request(MAILBOX, CTX),
    ).rejects.toMatchObject({ code: ErrorCode.AUTH_CEREMONY_UNAVAILABLE });

    // The BFF web-ceremony path: the approved configuration is applied as
    // given (recovery 1800 s, setup 259200 s, 3 issues per 3600 s per account
    // and purpose, 3 claim attempts, 3 failed verifications per 900 s) ...
    const bffApproved = await bffIssued(BFF_APPROVED_ENV);
    const bffOther = await bffIssued(BFF_OTHER_ENV);
    const bff = {
      approved: {
        ...bffApproved,
        issuesAtLimit: [
          await bffIssuesAt(BFF_APPROVED_ENV, 2),
          await bffIssuesAt(BFF_APPROVED_ENV, 3),
        ],
        claimBound: await bffClaimBound(BFF_APPROVED_ENV),
        verify: await bffVerifyBudget(BFF_APPROVED_ENV),
      },
      // ... and so is any other configured value: nothing is a code constant.
      other: {
        ...bffOther,
        issuesAtLimit: [
          await bffIssuesAt(BFF_OTHER_ENV, 1),
          await bffIssuesAt(BFF_OTHER_ENV, 2),
        ],
        claimBound: await bffClaimBound(BFF_OTHER_ENV),
        verify: await bffVerifyBudget(BFF_OTHER_ENV),
      },
    };
    expect(bff).toEqual({
      approved: {
        window: [3600 * 1000, 3600 * 1000],
        lifetimes: [
          ['RECOVERY', 1800 * 1000],
          ['SETUP', 259200 * 1000],
        ],
        issuesAtLimit: [1, 0],
        claimBound: 3,
        verify: [900 * 1000, 3],
      },
      other: {
        window: [1200 * 1000, 1200 * 1000],
        lifetimes: [
          ['RECOVERY', 900 * 1000],
          ['SETUP', 7200 * 1000],
        ],
        issuesAtLimit: [1, 0],
        claimBound: 2,
        verify: [1800 * 1000, 4],
      },
    });

    // No code default: an unconfigured or partial configuration refuses
    // before any link row or budget row is written.
    const refused = await Promise.all(
      [
        {},
        { ...BFF_APPROVED_ENV, BFF_RECOVERY_LINK_SECONDS: '' },
        { ...BFF_APPROVED_ENV, BFF_VERIFICATION_LIMIT: undefined },
      ].map(async (env) => {
        const limitsEnv = env as Record<string, string>;
        const b = bffRuntime(limitsEnv);
        await b.runtime.recovery.issueSetupLink(USER);
        const claim = await b.runtime.recovery
          .complete(
            'PASSWORD_RECOVERY',
            createCeremonyToken(),
            'Str0ng!Passw0rd',
            'i1',
            PORTAL,
          )
          .catch((e: { code?: string }) => e.code);
        const failures = {
          create: jest.fn().mockResolvedValue({ id: 'r1' }),
          count: jest.fn().mockResolvedValue(1),
        };
        const budget = await new CeremonyBudgetStore(
          { bff_ceremony_failures: failures } as never,
          loadWebCeremonyLimits(limitsEnv),
        )
          .reserve(USER, 'MFA_ENROLL', NOW)
          .catch((e: { code?: string }) => e.code);
        return [
          loadWebCeremonyLimits(limitsEnv),
          b.prisma.$transaction.mock.calls.length,
          b.links.findUnique.mock.calls.length,
          claim,
          budget,
          failures.create.mock.calls.length,
        ];
      }),
    );
    expect(refused).toEqual(
      Array(3).fill([
        null,
        0,
        0,
        ErrorCode.AUTH_CEREMONY_UNAVAILABLE,
        ErrorCode.AUTH_CEREMONY_UNAVAILABLE,
        0,
      ]),
    );

    // A configured value above 30 days, outside the AUTH-CEREMONY-LIFETIMES
    // bounds, or a setup link outliving the invitation refuses at boot: the
    // runtime is never built, so no link or budget row can be written.
    const bootRefused = [
      ['BFF_RECOVERY_LINK_SECONDS', String(31 * 86400)],
      ['BFF_RECOVERY_LINK_SECONDS', '3601'],
      // One over each database ceiling is refused too.
      ['BFF_RECOVERY_LINK_SECONDS', '1801'],
      ['BFF_CEREMONY_CLAIM_ATTEMPTS', '4'],
      ['BFF_CEREMONY_CLAIM_ATTEMPTS', '6'],
      ['BFF_VERIFICATION_LIMIT', '6'],
      ['BFF_SETUP_LINK_SECONDS', '259201'],
    ].map(([name, raw]) => {
      const prisma = { $transaction: jest.fn(), $queryRaw: jest.fn() };
      let refusal: unknown;
      try {
        createWebCeremoniesRuntime(
          { ...bffSwitches(), ...BFF_APPROVED_ENV, [name]: raw },
          { policy: { name: 'policy' } } as never,
          prisma as never,
        );
      } catch (error) {
        refusal = error;
      }
      return [
        refusal instanceof WebCeremonyConfigError ? refusal.variable : refusal,
        prisma.$transaction.mock.calls.length +
          prisma.$queryRaw.mock.calls.length,
      ];
    });
    expect(bootRefused).toEqual([
      ['BFF_RECOVERY_LINK_SECONDS', 0],
      ['BFF_RECOVERY_LINK_SECONDS', 0],
      ['BFF_RECOVERY_LINK_SECONDS', 0],
      ['BFF_CEREMONY_CLAIM_ATTEMPTS', 0],
      ['BFF_CEREMONY_CLAIM_ATTEMPTS', 0],
      ['BFF_VERIFICATION_LIMIT', 0],
      ['BFF_SETUP_LINK_SECONDS', 0],
    ]);

    // The code constant no longer carries any of the five values.
    expect(Object.keys(CEREMONY_LIMITS).sort()).toEqual([
      'enrolmentPendingMs',
      'maxActiveFactors',
      'providerAttemptMs',
      'totpStepMs',
    ]);
  });
});
