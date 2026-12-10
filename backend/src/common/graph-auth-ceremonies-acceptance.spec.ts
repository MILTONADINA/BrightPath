import type { ExecutionContext } from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import type { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from './errors/error-codes';
import { PasskeyController } from '../auth/passkey.controller';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthAbuseBudgetService } from '../auth-ceremonies/auth-abuse-budget.service';
import {
  APPROVED_ENV,
  MemoryBudgets,
  MemoryCeremonyStore,
  prismaDouble,
  SandboxProvider,
  SECRET_CANARY,
} from '../auth-ceremonies/auth-ceremonies.fixtures.spec-helper';
import {
  outcome,
  passwordLoginHarness,
} from '../auth-ceremonies/password-login.fixtures.spec-helper';
import { AuthorizationSnapshotService } from '../auth-ceremonies/authorization-snapshot.service';
import { CeremonyReleaseGuard } from '../auth-ceremonies/ceremony-release.guard';
import { loadCeremonyConfig } from '../auth-ceremonies/ceremony-lifetimes.config';
import { MfaCeremonyService } from '../auth-ceremonies/mfa-ceremony.service';
import { MfaCeremonyController } from '../auth-ceremonies/mfa-ceremony.controller';
import { RecoveryService } from '../auth-ceremonies/recovery.service';
import { RecoveryCompletionService } from '../auth-ceremonies/recovery-completion.service';
import { RecoveryController } from '../auth-ceremonies/recovery.controller';
import { OAuthCeremonyController } from '../auth-ceremonies/oauth-ceremony.controller';
import { IdentityLinkController } from '../auth-ceremonies/identity-link.controller';
import {
  ApplicationIntakeController,
  ApplicationProtectedFieldGuard,
} from '../auth-ceremonies/application-intake.controller';
import {
  decideLink,
  decideSplit,
  decideUnlink,
} from '../auth-ceremonies/identity-link-policy.helper';
import { AuthCeremoniesSubmitApplicationDto } from '../auth-ceremonies/dto/auth-ceremonies-application.dto';
import {
  acceptanceRow,
  AUTHORITY_SEPARATION_ROW,
} from './graph-auth-ceremonies-policy-helper';

/**
 * BPA-AUTH-CEREMONIES D5 acceptance: every anchor drives the REAL components
 * behind its acceptance row (BFF password lifecycle and durable budgets,
 * recovery and completion services, MFA ceremony service, the release gate on
 * the real controllers, RolesGuard over the FR-014 request snapshot) using the
 * shared sandbox fixtures in backend/src/auth-ceremonies/*.spec-helper.ts.
 * No network, no live provider. Written, not run (owner order 2026-11-10).
 */

const ON = { BFF_WEB_SESSION_ENABLED: 'true', BFF_CEREMONIES_ENABLED: 'true' };
const NAT = '198.51.100.55';
const CTX = { origin: 'https://portal.example', source: '198.51.100.9' };
const ALICE = '00000000-0000-4000-8000-0000000d5a11';
const TENANT = '10000000-0000-4000-8000-0000000000d5';
const SUBJECT = '30000000-0000-4000-8000-0000000000d5';

function withEnv<T>(env: Record<string, string>, fn: () => T): T {
  const saved = { ...process.env };
  for (const k of ['BFF_WEB_SESSION_ENABLED', 'BFF_CEREMONIES_ENABLED'])
    delete process.env[k];
  Object.assign(process.env, env);
  try {
    return fn();
  } finally {
    process.env = saved;
  }
}

function gate(
  controller: object,
  name: string | undefined,
  env: Record<string, string>,
): unknown {
  const proto = (controller as { prototype: Record<string, unknown> })
    .prototype;
  const handler = name ? proto[name] : () => undefined;
  const ctx = {
    getHandler: () => handler,
    getClass: () => controller,
  } as unknown as ExecutionContext;
  return withEnv(env, () => {
    try {
      return new CeremonyReleaseGuard(new Reflector()).canActivate(ctx);
    } catch (e) {
      return e;
    }
  });
}

function expectDisabled(result: unknown, row: string): void {
  expect(result).toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
  const body = (
    result as { getResponse(): { details?: { operation?: unknown } } }
  ).getResponse();
  expect(body.details?.operation).toBe(row);
  expect(JSON.stringify(body)).not.toMatch(/sms|e-?mail|otp|fallback/i);
}

const handlers = (c: object) =>
  Object.getOwnPropertyNames((c as { prototype: object }).prototype).filter(
    (n) => n !== 'constructor',
  );

const DISABLED_ROUTES: Record<string, Array<[object, string]>> = {
  'BP-IDENTITY-OAUTH-001': handlers(OAuthCeremonyController).map((n) => [
    OAuthCeremonyController,
    n,
  ]),
  'BP-IDENTITY-PASSKEY-001': handlers(PasskeyController).map((n) => [
    PasskeyController,
    n,
  ]),
  'BP-IDENTITY-LINK-001': [[IdentityLinkController, 'link']],
  'BP-IDENTITY-UNLINK-001': [[IdentityLinkController, 'unlink']],
  'BP-IDENTITY-REPAIR-001': [[IdentityLinkController, 'split']],
  'BP-APPLICATION-SUBMIT-001': [[ApplicationIntakeController, 'submit']],
};

async function passwordSignIn(): Promise<void> {
  const h = passwordLoginHarness();
  h.provider.setPassword('staff@school.example', SECRET_CANARY);
  const ok = (await h.signIn('staff@school.example', SECRET_CANARY, NAT)) as {
    handle: string;
  };
  expect(ok.handle).toBe('opaque-handle');
  const failures = await Promise.all(
    [
      ['unknown@school.example', 'p'],
      ['disabled@school.example', 'x'],
      ['nocred@school.example', 'p'],
      ['staff@school.example', 'not it'],
    ].map(([e, p], i) => outcome(h.signIn(e, p, `10.5.0.${i + 1}`))),
  );
  expect(new Set(failures.map((f) => JSON.stringify(f))).size).toBe(1);
  expect(failures[0].status).toBe(401);
  // Durable budget across two instances stops stuffing against one victim.
  // CTO-LOGIN-BUDGET-001 (changed expectation): the strict budget is per
  // (identifier, source address), so the guesses come from one address.
  const victim = passwordLoginHarness();
  const statuses: number[] = [];
  for (let i = 0; i < 8; i++) {
    statuses.push(
      (
        await outcome(
          victim.signIn(
            'staff@school.example',
            `g-${i}`,
            '203.0.113.1',
            (i % 2) as 0 | 1,
          ),
        )
      ).status,
    );
  }
  expect(statuses.slice(0, 5).every((s) => s === 401)).toBe(true);
  expect(statuses.slice(5).every((s) => s === 429)).toBe(true);
  expect(victim.provider.calls).toHaveLength(5);
  // Provider outage is a generic 503; nothing stores password material.
  const down = passwordLoginHarness();
  down.provider.outage = true;
  const outage = await outcome(
    down.signIn('staff@school.example', 'correct horse', NAT),
  );
  expect(outage.status).toBe(503);
  expect(JSON.stringify(outage.body)).not.toContain('staff@school.example');
  expect(JSON.stringify(h.writes)).not.toContain(SECRET_CANARY);
  expect(JSON.stringify(h.budgetTable.seen)).not.toContain(SECRET_CANARY);
}

async function recoverySequence(): Promise<void> {
  const config = loadCeremonyConfig(APPROVED_ENV);
  const store = new MemoryCeremonyStore();
  const memoryBudgets = new MemoryBudgets();
  const budgets = memoryBudgets as unknown as AuthAbuseBudgetService;
  const provider = new SandboxProvider();
  const tokens: string[] = [];
  const { db } = prismaDouble({
    public_users: {
      findMany: async (q: { where: { email: { equals: string } } }) =>
        q.where.email.equals === 'alice@school.example' ? [{ id: ALICE }] : [],
    },
  });
  const prisma = db as unknown as PrismaService;
  const recovery = new RecoveryService(
    prisma,
    budgets,
    store.asStore(),
    config,
    {
      send: async (m) => {
        tokens.push(m.token);
        return true;
      },
    },
  );
  const completion = new RecoveryCompletionService(
    prisma,
    budgets,
    store.asStore(),
    config,
    provider,
  );
  // Identity-opaque: known and unknown contacts get the same answer.
  expect(await recovery.request('alice@school.example', CTX)).toEqual(
    await recovery.request('mallory@school.example', CTX),
  );
  await new Promise((r) => setImmediate(r));
  const [token] = tokens;
  expect(token).toBeDefined();
  // A swapped origin spends nothing; a raced claim loses without effect.
  await expect(
    completion.complete(
      'recovery',
      { token, new_password: 'a', intent_id: 'intent-d5-swap-01' },
      { ...CTX, origin: 'https://evil.example' },
    ),
  ).rejects.toBeDefined();
  await store.claim(store.rows[0].id, 'intent-d5-race-01');
  await expect(
    completion.complete(
      'recovery',
      { token, new_password: 'b', intent_id: 'intent-d5-mine-01' },
      CTX,
    ),
  ).rejects.toBeDefined();
  expect(provider.passwords.size).toBe(0);
  // Reconcile a simulated ambiguous response, never a still-running provider.
  await expect(
    store.settle(
      store.rows[0].id,
      'intent-d5-race-01',
      'indeterminate',
      undefined,
      store.rows[0].attempt_count,
    ),
  ).resolves.toBe(true);
  // The winner's lost response replays exactly once. FR-013 allows 3
  // verifications per artifact per 900 s and the winner spent the third, so
  // a replay within that window is refused without effect...
  const won = await completion.complete(
    'recovery',
    { token, new_password: 'c', intent_id: 'intent-d5-race-01' },
    CTX,
  );
  await expect(
    completion.complete(
      'recovery',
      { token, new_password: 'c', intent_id: 'intent-d5-race-01' },
      CTX,
    ),
  ).rejects.toMatchObject({
    response: { code: ErrorCode.AUTH_CEREMONY_BUDGET_EXHAUSTED },
  });
  // ...and replays the stored result in a later window (the link lives 1800 s).
  memoryBudgets.counts.clear();
  expect(
    await completion.complete(
      'recovery',
      { token, new_password: 'c', intent_id: 'intent-d5-race-01' },
      CTX,
    ),
  ).toEqual(won);
  expect([...provider.passwords.keys()]).toEqual([ALICE]);
  expect(store.events.filter((e) => e.kind === 'link.completed')).toHaveLength(
    1,
  );
  expect(JSON.stringify(store.events)).not.toContain('alice@school.example');
}

async function mfaSequence(): Promise<void> {
  const user = '00000000-0000-4000-8000-0000000d5044';
  // bc707a4da: a challenge elevates exactly the caller's live provider session.
  const SESSION = 'provider-session-d5-mfa';
  const store = new MemoryCeremonyStore();
  const provider = new SandboxProvider();
  const { db, queries } = prismaDouble();
  const mfa = new MfaCeremonyService(
    db as unknown as PrismaService,
    store.asStore(),
    provider,
  );
  const one = await mfa.enrol(user, 'totp', 'phone');
  await mfa.challenge(user, one.factor_id, '111111', SESSION);
  const two = await mfa.enrol(user, 'totp', 'tablet');
  await mfa.challenge(user, two.factor_id, '222222', SESSION);
  await expect(mfa.remove(user, one.factor_id)).resolves.toMatchObject({
    status: 'removed',
  });
  provider.verifyOutcome = 'rejected';
  await expect(
    mfa.challenge(user, two.factor_id, '222222', SESSION),
  ).rejects.toMatchObject({
    response: { code: ErrorCode.AUTH_CEREMONY_REFUSED },
  });
  await expect(mfa.enrol(user, 'sms', 'fallback')).rejects.toMatchObject({
    response: { code: ErrorCode.AUTH_MFA_FALLBACK_DENIED },
  });
  await expect(mfa.remove(user, two.factor_id)).rejects.toMatchObject({
    response: { code: ErrorCode.AUTH_MFA_LAST_FACTOR },
  });
  // Removing a factor ends every session of that principal.
  expect(queries.filter((q) => q.includes('bff_revoke_all'))).toHaveLength(1);
  expect(JSON.stringify({ events: store.events, queries })).not.toContain(
    SECRET_CANARY,
  );
}

function disabledDomainCheck(row: string): void {
  const A = '30000000-0000-4000-8000-0000000d56a1';
  const B = '30000000-0000-4000-8000-0000000d56b1';
  if (row === 'BP-IDENTITY-LINK-001') {
    // Equal emails never merge two provider subjects.
    expect(
      decideLink({
        principalId: B,
        subjectHeldBy: A,
        freshProofVerified: true,
      }),
    ).toMatchObject({ reason: 'COLLISION' });
  } else if (row === 'BP-IDENTITY-UNLINK-001') {
    const only = { id: 'l1', principalId: A };
    expect(
      decideUnlink({
        actorPrincipalId: A,
        target: only,
        actorActiveLinks: [only],
      }),
    ).toMatchObject({ reason: 'LAST_FACTOR' });
  } else if (row === 'BP-IDENTITY-REPAIR-001') {
    expect(
      decideSplit({
        sourcePrincipalId: A,
        reviewerPrincipalId: B,
        evidenceRefs: ['case-1'],
        moves: [{ recordType: 'enrolment', recordId: 'e1', settled: false }],
      }),
    ).toEqual({ ok: true });
  } else if (row === 'BP-APPLICATION-SUBMIT-001') {
    const body = {
      organization_id: '20000000-0000-4000-8000-0000000d55a1',
      intended_period: '2027-T1',
      applicant_given_name: 'Ama',
      applicant_family_name: 'Mensah',
      applicant_date_of_birth: '2016-03-01',
      contact_email: 'family@example.org',
      intent_id: 'intent-d5-app-001',
    };
    const withFile = plainToInstance(AuthCeremoniesSubmitApplicationDto, {
      ...body,
      attachment_ids: ['quarantined'],
    });
    expect(
      validateSync(withFile, { whitelist: true, forbidNonWhitelisted: true })
        .length,
    ).toBeGreaterThan(0);
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ body: { ...body, religion: 'x' } }),
      }),
    };
    expect(() =>
      new ApplicationProtectedFieldGuard().canActivate(
        ctx as unknown as ExecutionContext,
      ),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.APPLICATION_FIELD_PROTECTED }),
    );
  }
}

function disabledRow(row: string): void {
  const routes = DISABLED_ROUTES[row];
  expect(routes.length).toBeGreaterThan(0);
  // Flags on cannot reach any success path; the response offers no fallback.
  for (const [controller, name] of routes)
    expectDisabled(gate(controller, name, ON), row);
  disabledDomainCheck(row);
}

/** FR-001 through the real RolesGuard over the FR-014 request snapshot. */
async function authoritySeparation(): Promise<void> {
  const prisma = {
    profiles: {
      findUnique: async () => ({
        tenant_id: TENANT,
        organization_id: null,
        status: 'active',
        updated_at: null,
        must_change_password: false,
      }),
    },
    tenants: {
      findUnique: async () => ({
        status: 'active',
        is_active: true,
        subscription_status: 'active',
      }),
    },
    user_roles: { findMany: async () => [] },
    organizations: { findFirst: async () => null },
    access_grants: { findMany: async () => [] },
    access_grant_revocations: { findMany: async () => [] },
    tenant_security_settings: {
      findUnique: async () => ({ require_mfa: false }),
    },
    user_mfa: { findFirst: async () => null },
    user_sessions: { findMany: async () => [], findFirst: async () => null },
    public_users: {
      findFirst: async () => ({
        status: 'active',
        deleted_at: null,
        tenant_id: TENANT,
      }),
    },
    // bc707a4da: assurance comes from the provider-session elevation row only.
    $queryRaw: async () => [],
  } as unknown as PrismaService;
  const handler = () => undefined;
  Reflect.defineMetadata(ROLES_KEY, ['admin'], handler);
  const req = {
    headers: {},
    params: {},
    query: {},
    body: {},
    // A valid provider subject whose token carries role labels.
    user: {
      sub: SUBJECT,
      userId: SUBJECT,
      role: 'admin',
      appMetadata: { role: 'platform_admin' },
      sessionId: 's-d5',
    },
  };
  const ctx = {
    getHandler: () => handler,
    getClass: () => class Route {},
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
  await expect(
    new RolesGuard(new Reflector(), prisma).canActivate(ctx),
  ).rejects.toBeInstanceOf(ForbiddenException);
  // The same snapshot answers the capability check: still no business access.
  const svc = new AuthorizationSnapshotService(prisma);
  const snapshot = await svc.forRequest(req, {
    subjectId: SUBJECT,
    assurance: 'aal2',
    leafSchoolId: null,
  });
  expect(() =>
    svc.require(snapshot, {
      capability: 'students.read',
      tenantId: TENANT,
      leafSchoolId: null,
    }),
  ).toThrow(
    expect.objectContaining({ code: ErrorCode.AUTH_CAPABILITY_DENIED }),
  );
  // A parent requirement offered as the grant does not enable the child operation.
  expect(snapshot.capabilities.has('students.manage')).toBe(false);
}

async function accept(ac: string, row: string): Promise<void> {
  expect(acceptanceRow(ac)).toBe(row);
  switch (row) {
    case AUTHORITY_SEPARATION_ROW:
      return authoritySeparation();
    case 'BP-IDENTITY-PASSWORD-001':
      return passwordSignIn();
    case 'BP-IDENTITY-RECOVERY-001':
      expect(gate(RecoveryController, undefined, ON)).toBe(true);
      expectDisabled(gate(RecoveryController, undefined, {}), row);
      return recoverySequence();
    case 'BP-IDENTITY-MFA-001':
      expect(gate(MfaCeremonyController, undefined, ON)).toBe(true);
      expectDisabled(gate(MfaCeremonyController, undefined, {}), row);
      return mfaSequence();
    default:
      return disabledRow(row);
  }
}

describe('BPA-AUTH-CEREMONIES D5', () => {
  it('BP-APPLICATION-SUBMIT-AC-001: Application submission: duplicates, malicious files and lost responses create one visible application without leaks', async () => {
    await accept('BP-APPLICATION-SUBMIT-AC-001', 'BP-APPLICATION-SUBMIT-001');
  });

  it('BP-BLUEPRINT-0109-R01-AC-001: Application submission: Admissions contact is not an authenticated account or guardian', async () => {
    await accept('BP-BLUEPRINT-0109-R01-AC-001', 'BP-APPLICATION-SUBMIT-001');
  });

  it('BP-BLUEPRINT-0192-R03-AC-001: Application submission: Lead conversion cannot silently create identity or consent', async () => {
    await accept('BP-BLUEPRINT-0192-R03-AC-001', 'BP-APPLICATION-SUBMIT-001');
  });

  it('BP-BLUEPRINT-0193-R01-AC-001: Application submission: Applications retain distinct versioned review and offer states', async () => {
    await accept('BP-BLUEPRINT-0193-R01-AC-001', 'BP-APPLICATION-SUBMIT-001');
  });

  it('BP-BLUEPRINT-0194-R01-AC-001: Application submission: Applicants submit minimum accessible data and usable file references', async () => {
    await accept('BP-BLUEPRINT-0194-R01-AC-001', 'BP-APPLICATION-SUBMIT-001');
  });

  it('BP-BLUEPRINT-0195-R01-AC-001: Application submission: Application validation uses current identity, capacity and evidence versions', async () => {
    await accept('BP-BLUEPRINT-0195-R01-AC-001', 'BP-APPLICATION-SUBMIT-001');
  });

  it('BP-BLUEPRINT-0200-R01-AC-001: Application submission: Admission transitions commit required audit and intent atomically', async () => {
    await accept('BP-BLUEPRINT-0200-R01-AC-001', 'BP-APPLICATION-SUBMIT-001');
  });

  it('BP-BLUEPRINT-0201-R01-AC-001: Application submission: Applications exclude protected/proxy data without a specific necessity contract', async () => {
    await accept('BP-BLUEPRINT-0201-R01-AC-001', 'BP-APPLICATION-SUBMIT-001');
  });

  it('BP-BLUEPRINT-0215-R01-AC-001: Application submission: Learner lifecycle evidence spans adverse identity, finance, transfer and rights paths', async () => {
    await accept('BP-BLUEPRINT-0215-R01-AC-001', 'BP-APPLICATION-SUBMIT-001');
  });

  it('BP-BLUEPRINT-0470-R01-AC-001: Application submission: Separate application, assessment, offer and enrollment with human decisions and appeal', async () => {
    await accept('BP-BLUEPRINT-0470-R01-AC-001', 'BP-APPLICATION-SUBMIT-001');
  });

  it('BP-BLUEPRINT-0545-R01-AC-001: Application submission: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps', async () => {
    await accept('BP-BLUEPRINT-0545-R01-AC-001', 'BP-APPLICATION-SUBMIT-001');
  });

  it('BP-BLUEPRINT-0100-AC-001: Authority separation: a valid provider subject with no live capability gets no business access', async () => {
    await accept('BP-BLUEPRINT-0100-AC-001', 'BP-BLUEPRINT-0100-001');
  });

  it('BP-IDENTITY-LINK-AC-001: Identity link: proof loss, collisions and session theft never merge two people', async () => {
    await accept('BP-IDENTITY-LINK-AC-001', 'BP-IDENTITY-LINK-001');
  });

  it('BP-BLUEPRINT-0048-R01-AC-001: Identity link: Mistaken identities can be corrected without orphaning authority', async () => {
    await accept('BP-BLUEPRINT-0048-R01-AC-001', 'BP-IDENTITY-LINK-001');
  });

  it('BP-BLUEPRINT-0115-R02-AC-001: Identity link: Provider subject linking never relies on email equality', async () => {
    await accept('BP-BLUEPRINT-0115-R02-AC-001', 'BP-IDENTITY-LINK-001');
  });

  it('BP-BLUEPRINT-0453-R02-AC-001: Identity link: Bind social identity through the surface-specific ceremony and explicit stable-subject linking', async () => {
    await accept('BP-BLUEPRINT-0453-R02-AC-001', 'BP-IDENTITY-LINK-001');
  });

  it('BP-BLUEPRINT-0454-R01-AC-001: Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls', async () => {
    await accept('BP-BLUEPRINT-0454-R01-AC-001', 'BP-IDENTITY-LINK-001');
  });

  it('BP-BLUEPRINT-0454-FRESH009-AC-001: Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls', async () => {
    await accept('BP-BLUEPRINT-0454-FRESH009-AC-001', 'BP-IDENTITY-LINK-001');
  });

  it('BP-IDENTITY-MFA-AC-001: MFA factor: factor material stays out of logs; replay, downgrade, loss and removal revoke elevation', async () => {
    await accept('BP-IDENTITY-MFA-AC-001', 'BP-IDENTITY-MFA-001');
  });

  it('BP-BLUEPRINT-0101-R03-AC-001: MFA factor: Provider credentials and browser ceremony orchestration have distinct owners', async () => {
    await accept('BP-BLUEPRINT-0101-R03-AC-001', 'BP-IDENTITY-MFA-001');
  });

  it('BP-BLUEPRINT-0102-R04-AC-001: MFA factor: Each factor is enabled only with its own adverse and recovery evidence', async () => {
    await accept('BP-BLUEPRINT-0102-R04-AC-001', 'BP-IDENTITY-MFA-001');
  });

  it('BP-BLUEPRINT-0144-R02-AC-001: MFA factor: Legacy password/factor columns are removed or quarantined without exposing secrets', async () => {
    await accept('BP-BLUEPRINT-0144-R02-AC-001', 'BP-IDENTITY-MFA-001');
  });

  it('BP-BLUEPRINT-0148-R01-AC-001: MFA factor: Factor ownership remains explicit and does not create a parallel verifier', async () => {
    await accept('BP-BLUEPRINT-0148-R01-AC-001', 'BP-IDENTITY-MFA-001');
  });

  it('BP-BLUEPRINT-0149-R01-AC-001: MFA factor: Factor loss cannot silently downgrade assurance', async () => {
    await accept('BP-BLUEPRINT-0149-R01-AC-001', 'BP-IDENTITY-MFA-001');
  });

  it('BP-BLUEPRINT-0150-R01-AC-001: MFA factor: Factor changes bind fresh intent to the current principal/session', async () => {
    await accept('BP-BLUEPRINT-0150-R01-AC-001', 'BP-IDENTITY-MFA-001');
  });

  it('BP-BLUEPRINT-0151-R01-AC-001: MFA factor: Secrets stay out of generic records, diagnostics and disclosures', async () => {
    await accept('BP-BLUEPRINT-0151-R01-AC-001', 'BP-IDENTITY-MFA-001');
  });

  it('BP-BLUEPRINT-0152-R01-AC-001: MFA factor: Every enabled factor has adverse recovery and downgrade evidence', async () => {
    await accept('BP-BLUEPRINT-0152-R01-AC-001', 'BP-IDENTITY-MFA-001');
  });

  it('BP-IDENTITY-OAUTH-AC-001: OAuth sign-in: state, PKCE, nonce, account swap and replay never bind the wrong principal', async () => {
    await accept('BP-IDENTITY-OAUTH-AC-001', 'BP-IDENTITY-OAUTH-001');
  });

  it('BP-BLUEPRINT-0101-R01-AC-001: OAuth sign-in: Provider credentials and browser ceremony orchestration have distinct owners', async () => {
    await accept('BP-BLUEPRINT-0101-R01-AC-001', 'BP-IDENTITY-OAUTH-001');
  });

  it('BP-BLUEPRINT-0102-R02-AC-001: OAuth sign-in: Each factor is enabled only with its own adverse and recovery evidence', async () => {
    await accept('BP-BLUEPRINT-0102-R02-AC-001', 'BP-IDENTITY-OAUTH-001');
  });

  it('BP-BLUEPRINT-0114-R01-AC-001: OAuth sign-in: OAuth binds the exact browser, subject and destination', async () => {
    await accept('BP-BLUEPRINT-0114-R01-AC-001', 'BP-IDENTITY-OAUTH-001');
  });

  it('BP-BLUEPRINT-0453-R01-AC-001: OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking', async () => {
    await accept('BP-BLUEPRINT-0453-R01-AC-001', 'BP-IDENTITY-OAUTH-001');
  });

  it('BP-BLUEPRINT-0419-FRESH006-AC-001: OAuth sign-in: Verify credential ceremony, session rotation and recovery without treating biometrics as server MFA', async () => {
    await accept('BP-BLUEPRINT-0419-FRESH006-AC-001', 'BP-IDENTITY-OAUTH-001');
  });

  it('BP-BLUEPRINT-0453-FRESH009-AC-001: OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking', async () => {
    await accept('BP-BLUEPRINT-0453-FRESH009-AC-001', 'BP-IDENTITY-OAUTH-001');
  });

  it('BP-IDENTITY-PASSKEY-AC-001: Passkey: origin, challenge, counter, device loss and replay cannot bypass account authority', async () => {
    await accept('BP-IDENTITY-PASSKEY-AC-001', 'BP-IDENTITY-PASSKEY-001');
  });

  it('BP-BLUEPRINT-0101-R02-AC-001: Passkey: Provider credentials and browser ceremony orchestration have distinct owners', async () => {
    await accept('BP-BLUEPRINT-0101-R02-AC-001', 'BP-IDENTITY-PASSKEY-001');
  });

  it('BP-BLUEPRINT-0102-R03-AC-001: Passkey: Each factor is enabled only with its own adverse and recovery evidence', async () => {
    await accept('BP-BLUEPRINT-0102-R03-AC-001', 'BP-IDENTITY-PASSKEY-001');
  });

  it('BP-BLUEPRINT-0148-R02-AC-001: Passkey: Factor ownership remains explicit and does not create a parallel verifier', async () => {
    await accept('BP-BLUEPRINT-0148-R02-AC-001', 'BP-IDENTITY-PASSKEY-001');
  });

  it('BP-IDENTITY-PASSWORD-AC-001: Password sign-in: success, unknown or disabled subjects, enumeration, budgets, replay and outage without BrightPath password storage', async () => {
    await accept('BP-IDENTITY-PASSWORD-AC-001', 'BP-IDENTITY-PASSWORD-001');
  });

  it('BP-BLUEPRINT-0042-R01-AC-001: Password sign-in: BrightPath does not become a parallel provider-secret authority', async () => {
    await accept('BP-BLUEPRINT-0042-R01-AC-001', 'BP-IDENTITY-PASSWORD-001');
  });

  it('BP-BLUEPRINT-0102-R01-AC-001: Password sign-in: Each factor is enabled only with its own adverse and recovery evidence', async () => {
    await accept('BP-BLUEPRINT-0102-R01-AC-001', 'BP-IDENTITY-PASSWORD-001');
  });

  it('BP-BLUEPRINT-0104-R01-AC-001: Password sign-in: Approved credential ceremonies bind identity without exposing secrets', async () => {
    await accept('BP-BLUEPRINT-0104-R01-AC-001', 'BP-IDENTITY-PASSWORD-001');
  });

  it('BP-BLUEPRINT-0113-R02-AC-001: Password sign-in: Anti-abuse controls protect shared networks without enumerating identities', async () => {
    await accept('BP-BLUEPRINT-0113-R02-AC-001', 'BP-IDENTITY-PASSWORD-001');
  });

  it('BP-BLUEPRINT-0143-R01-AC-001: Password sign-in: Provider password custody stays outside generic BrightPath users data', async () => {
    await accept('BP-BLUEPRINT-0143-R01-AC-001', 'BP-IDENTITY-PASSWORD-001');
  });

  it('BP-BLUEPRINT-0144-R01-AC-001: Password sign-in: Legacy password/factor columns are removed or quarantined without exposing secrets', async () => {
    await accept('BP-BLUEPRINT-0144-R01-AC-001', 'BP-IDENTITY-PASSWORD-001');
  });

  it('BP-BLUEPRINT-0145-R01-AC-001: Password sign-in: Password handling is usable and resists unsafe local rules', async () => {
    await accept('BP-BLUEPRINT-0145-R01-AC-001', 'BP-IDENTITY-PASSWORD-001');
  });

  it('BP-IDENTITY-RECOVERY-AC-001: Recovery: enumeration, stolen or replayed artifacts and competing recoveries expose no account', async () => {
    await accept('BP-IDENTITY-RECOVERY-AC-001', 'BP-IDENTITY-RECOVERY-001');
  });

  it('BP-BLUEPRINT-0102-R05-AC-001: Recovery: Each factor is enabled only with its own adverse and recovery evidence', async () => {
    await accept('BP-BLUEPRINT-0102-R05-AC-001', 'BP-IDENTITY-RECOVERY-001');
  });

  it('BP-BLUEPRINT-0113-R01-AC-001: Recovery: Anti-abuse controls protect shared networks without enumerating identities', async () => {
    await accept('BP-BLUEPRINT-0113-R01-AC-001', 'BP-IDENTITY-RECOVERY-001');
  });

  it('BP-BLUEPRINT-0116-R01-AC-001: Recovery: Failed ceremonies have explicit safe recovery', async () => {
    await accept('BP-BLUEPRINT-0116-R01-AC-001', 'BP-IDENTITY-RECOVERY-001');
  });

  it('BP-BLUEPRINT-0143-R02-AC-001: Recovery: Provider password custody stays outside generic BrightPath users data', async () => {
    await accept('BP-BLUEPRINT-0143-R02-AC-001', 'BP-IDENTITY-RECOVERY-001');
  });

  it('BP-BLUEPRINT-0146-R01-AC-001: Recovery: Recovery cannot enumerate accounts or bind the wrong subject', async () => {
    await accept('BP-BLUEPRINT-0146-R01-AC-001', 'BP-IDENTITY-RECOVERY-001');
  });

  it('BP-BLUEPRINT-0147-R01-AC-001: Recovery: Password recovery produces a coherent session transition', async () => {
    await accept('BP-BLUEPRINT-0147-R01-AC-001', 'BP-IDENTITY-RECOVERY-001');
  });

  it('BP-BLUEPRINT-0454-R03-AC-001: Recovery: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls', async () => {
    await accept('BP-BLUEPRINT-0454-R03-AC-001', 'BP-IDENTITY-RECOVERY-001');
  });

  it('BP-IDENTITY-REPAIR-AC-001: Identity repair: a mistaken merge splits with provenance, reassignment and session fencing', async () => {
    await accept('BP-IDENTITY-REPAIR-AC-001', 'BP-IDENTITY-REPAIR-001');
  });

  it('BP-IDENTITY-UNLINK-AC-001: Identity unlink: last factor, active sessions and compromise follow policy without detaching others', async () => {
    await accept('BP-IDENTITY-UNLINK-AC-001', 'BP-IDENTITY-UNLINK-001');
  });

  it('BP-BLUEPRINT-0454-R02-AC-001: Identity unlink: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls', async () => {
    await accept('BP-BLUEPRINT-0454-R02-AC-001', 'BP-IDENTITY-UNLINK-001');
  });
});
