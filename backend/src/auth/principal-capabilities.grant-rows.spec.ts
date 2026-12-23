import { randomUUID } from 'node:crypto';
import { ForbiddenException } from '@nestjs/common';
import {
  AUTHORITY_PATHS,
  EXIT_WORK_ITEM_KINDS,
  PRINCIPAL_OPERATION_METADATA,
} from '../common/capabilities/principal-capabilities.capabilities';
import { recheckDelayedWork } from '../common/graph-principal-capabilities-policy-helper';
import { MiscStaffImportWriteService } from '../misc/misc-staff-import-write.service';
import { PrincipalCapabilityGuard } from './principal-capabilities.guard';
import {
  EXIT_ITEM_INITIAL_STATE,
  runExitFence,
} from './principal-exit-fence.helper';
import {
  exitPrisma,
  issueHarness,
  transitionHarness,
} from './principal-capabilities.issue.spec-helper';
import {
  ADMIN,
  HOUR,
  MemoryGrantStore,
  NOW,
  OTHER,
  SCHOOL_A,
  SCHOOL_B,
  T1,
  TEACHER,
  actor,
  adminGrant,
  grant,
  liveFor,
  pinClockToNow,
  uniqueViolation,
} from './principal-capabilities.spec-helper';
import * as storeModule from './principal-grant.store';
import { echoingCreationFixture } from '../common/provisioning-receipt.spec-helper';

jest.mock('./session-tracking.helper', () => ({
  revokeAllUserSessions: jest.fn().mockResolvedValue({ count: 1 }),
}));
jest.mock('./session-reauth-proof.helper', () => ({
  findRecentSessionReauthProof: jest.fn().mockResolvedValue(null),
}));

const guardFor = (store: MemoryGrantStore, sub: string) => {
  jest.spyOn(storeModule, 'createPrismaGrantStore').mockReturnValue(store);
  const reflector = {
    getAllAndOverride: jest
      .fn()
      .mockReturnValue({ operationId: 'access.grant.read', scope: 'query' }),
  };
  const guard = new PrincipalCapabilityGuard(reflector as never, {} as never);
  const req = {
    user: { sub, tenant_id: T1 },
    query: { organization_id: SCHOOL_A },
  };
  const ctx = {
    getHandler: () => null,
    getClass: () => null,
    switchToHttp: () => ({ getRequest: () => req }),
  };
  return () => guard.canActivate(ctx as never);
};

const fenceFor = (prisma: ReturnType<typeof exitPrisma>, at: Date) => {
  const fence = {
    id: randomUUID(),
    tenant_id: T1,
    organization_id: SCHOOL_A,
    principal_id: TEACHER,
    created_by: ADMIN,
    effective_at: at,
  };
  for (const kind of EXIT_WORK_ITEM_KINDS) {
    prisma.items.push({
      fence_id: fence.id,
      tenant_id: T1,
      organization_id: SCHOOL_A,
      kind,
      state: EXIT_ITEM_INITIAL_STATE[kind],
    });
  }
  return fence;
};

const OP = 'test.fixture.grant-rows';

describe('feature 30 grant issue and revoke rows', () => {
  pinClockToNow();
  beforeAll(() => {
    PRINCIPAL_OPERATION_METADATA[OP] = {
      operationId: OP,
      scope: 'SCHOOL',
      relationship: 'NONE',
      purpose: 'NONE',
      time: 'GRANT_WINDOW',
      mfa: 'NONE',
      duty: 'NONE',
      delegable: true,
      paths: AUTHORITY_PATHS,
    };
  });
  afterAll(() => {
    delete PRINCIPAL_OPERATION_METADATA[OP];
  });
  afterEach(() => jest.restoreAllMocks());

  it('BP-GRANT-ISSUE-001 FR-009: one effective-dated grant within the derived ceiling, and an over-ceiling request leaves no row or event', async () => {
    const store = new MemoryGrantStore([adminGrant()]);
    const { issue } = issueHarness(store);
    const before = store.grants.length;
    const result = await issue({ operations: ['access.grant.read'] });
    expect(store.grants).toHaveLength(before + 1);
    expect(result.grant).toEqual(
      expect.objectContaining({
        principal_id: TEACHER,
        organization_id: SCHOOL_A,
        scope_kind: 'SCHOOL',
        operations: ['access.grant.read'],
        status: 'ACTIVE',
        granted_by: ADMIN,
      }),
    );
    expect(result.grant.effective_from).toEqual(NOW);
    expect(result.grant.delegable).toBe(false);
    const eventsBefore = store.events.length;
    await expect(
      issue({ operations: ['access.tenant_grant.issue'] }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.CEILING_EXCEEDED' });
    expect(store.grants).toHaveLength(before + 1);
    expect(store.events).toHaveLength(eventsBefore);
    store.conflicts.push({
      tenant_id: T1,
      organization_id: SCHOOL_A,
      operation_a: 'access.grant.read',
      operation_b: 'access.exit.fence',
    });
    await expect(
      issue({ operations: ['access.grant.read', 'access.exit.fence'] }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.DUTY_CONFLICT' });
    await expect(
      issue({ organization_id: SCHOOL_B, operations: ['access.grant.read'] }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.NOT_FOUND' });
    await expect(
      issue({
        organization_id: '20000000-0000-4000-8000-0000000000ff',
        operations: ['access.grant.read'],
      }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.NOT_FOUND' });
    expect(store.grants).toHaveLength(before + 1);
    expect(store.events).toHaveLength(eventsBefore);
  });

  it('BP-GRANT-ISSUE-001 FR-010: every adverse issue case leaves the live-grant set unchanged while a scoped low-rank capability succeeds', async () => {
    const own = adminGrant();
    const store = new MemoryGrantStore([own]);
    const { issue } = issueHarness(store);
    const live = () =>
      liveFor(store, TEACHER).length + liveFor(store, ADMIN).length;
    const baseline = live();
    await expect(issue({ principal_id: ADMIN })).rejects.toMatchObject({
      code: 'ACCESS.GRANT.SELF_ESCALATION',
    });
    await expect(issue({ organization_id: SCHOOL_B })).rejects.toMatchObject({
      code: 'ACCESS.GRANT.NOT_FOUND',
    });
    await expect(
      issue({}, { ...actor(), impersonated: true }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.SELF_ESCALATION' });
    expect(live()).toBe(baseline);
    const ok = await issue({ operations: ['access.grant.read'] });
    expect(ok.grant.operations).toEqual(['access.grant.read']);
    expect(ok.grant.operations).not.toContain('*');
    expect(live()).toBe(baseline + 1);
    await expect(
      issue({ operations: ['access.grant.read'] }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.DUPLICATE' });
    expect(live()).toBe(baseline + 1);
    await expect(
      issue({
        operations: ['access.exit.fence'],
        grantor_authority_stamp: 'f'.repeat(64),
      }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.STALE_GRANTOR' });
    store.conflicts.push({
      tenant_id: T1,
      organization_id: SCHOOL_A,
      operation_a: 'access.grant.read',
      operation_b: 'access.exit.fence',
    });
    await expect(
      issue({ operations: ['access.exit.fence'] }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.DUTY_CONFLICT' });
    expect(live()).toBe(baseline + 1);
    store.conflicts.length = 0;
    const racing = await Promise.allSettled([
      issue({ operations: ['access.exit.fence'] }),
      issue({ operations: ['access.exit.fence'] }),
    ]);
    expect(racing.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(live()).toBe(baseline + 2);
  });

  it('BP-GRANT-ISSUE-001 FR-010: an expired or wrong-school grant never lets a high-rank principal through', async () => {
    const expired = adminGrant({
      principal_id: TEACHER,
      operations: [OP],
      effective_to: new Date(NOW.getTime() - 1),
    });
    const elsewhere = adminGrant({
      principal_id: OTHER,
      operations: [OP],
      organization_id: SCHOOL_B,
    });
    const store = new MemoryGrantStore([expired, elsewhere]);
    const work = (principalId: string) => ({
      path: 'job' as const,
      tenantId: T1,
      organizationId: SCHOOL_A,
      principalId,
      operationId: OP,
      initiatedAt: NOW,
    });
    expect((await recheckDelayedWork(store, work(TEACHER), NOW)).outcome).toBe(
      'DENY',
    );
    expect((await recheckDelayedWork(store, work(OTHER), NOW)).outcome).toBe(
      'DENY',
    );
    const stale = issueHarness(
      new MemoryGrantStore([expired]),
    ).service.delegableSet(
      actor({ principalId: TEACHER }),
      'SCHOOL',
      SCHOOL_A,
      new MemoryGrantStore([expired]),
    );
    await expect(stale).rejects.toMatchObject({
      code: 'ACCESS.GRANT.NOT_FOUND',
    });
  });

  it('BP-GRANT-ISSUE-001 FR-011: a lost acknowledgement and a lost unique-index race each leave exactly one grant carrying provenance', async () => {
    const store = new MemoryGrantStore([adminGrant()]);
    const { issue } = issueHarness(store);
    const intent = randomUUID();
    const first = await issue({ intent_id: intent });
    const retry = await issue({ intent_id: intent });
    expect(retry.replayed).toBe(true);
    expect(retry.grant.id).toBe(first.grant.id);
    expect(first.grant).toEqual(
      expect.objectContaining({
        intent_id: intent,
        granted_by: ADMIN,
        version: 1,
      }),
    );
    expect(store.events.filter((e) => e.kind === 'ISSUED')).toHaveLength(1);
    jest.spyOn(store, 'createGrant').mockRejectedValueOnce(uniqueViolation());
    await expect(
      issue({ operations: ['access.exit.fence'] }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.DUPLICATE' });
    expect(liveFor(store, TEACHER)).toHaveLength(1);
  });

  it('BP-GRANT-ISSUE-001 FR-012: notification failure keeps the grant and the failed delivery, and success records no acceptance', async () => {
    const failing = issueHarness(
      new MemoryGrantStore([adminGrant()]),
      jest.fn().mockRejectedValue(new Error('PROVIDER_DOWN')),
    );
    const failed = await failing.issue();
    expect(failed.grant.status).toBe('ACTIVE');
    expect(failed.delivery).toEqual(
      expect.objectContaining({
        state: 'FAILED',
        failure_code: 'PROVIDER_DOWN',
      }),
    );
    expect(failing.prisma.rows).toEqual([
      expect.objectContaining({ grant_id: failed.grant.id, state: 'FAILED' }),
    ]);
    const okStore = new MemoryGrantStore([adminGrant()]);
    const ok = issueHarness(okStore);
    const sent = await ok.issue();
    expect(sent.delivery?.state).toBe('SENT');
    expect(
      Object.keys(sent.grant).filter((k) => /accept|exercise/i.test(k)),
    ).toEqual([]);
    expect(ok.prisma.rows).toHaveLength(1);
  });

  it('BP-GRANT-ISSUE-001 FR-013: hiring writes no role or grant, and the scheduled exit fences grants at the boundary keeping history', async () => {
    const forbidden = () => {
      throw new Error('hiring must not touch this model');
    };
    const prisma: Record<string, unknown> = {
      profiles: {
        findUnique: jest
          .fn()
          .mockImplementation(({ select }: { select?: { id?: boolean } }) =>
            select?.id ? null : { tenant_id: 't1', school_id: 's1' },
          ),
        create: jest.fn().mockResolvedValue({
          id: 'u9',
          tenant_id: 't1',
          full_name: 'A',
          email: 'a@b.c',
        }),
      },
      public_users: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      security_audit_events: {
        create: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue({ id: 'held-claim' }),
      },
      user_roles: {
        findMany: jest.fn().mockResolvedValue([{ role: 'admin' }]),
        create: jest.fn(),
        createMany: jest.fn(),
        upsert: jest.fn(),
      },
      staff: { create: jest.fn().mockResolvedValue({ id: 'st9' }) },
      organizations: { findFirst: jest.fn().mockResolvedValue({ id: 's1' }) },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      access_grants: {
        create: forbidden,
        createMany: forbidden,
        upsert: forbidden,
      },
    };
    prisma.$executeRaw = jest.fn().mockResolvedValue(1);
    prisma.$transaction = jest.fn((work: (tx: unknown) => unknown) =>
      work(prisma),
    );
    const inviteUserByEmail = jest
      .fn()
      .mockResolvedValue({ data: { user: { id: 'u9' } }, error: null });
    const supabase = {
      auth: {
        admin: {
          createUser: echoingCreationFixture(inviteUserByEmail),
          inviteUserByEmail,
          deleteUser: jest.fn(),
        },
      },
    };
    const hired = await new MiscStaffImportWriteService(
      prisma as never,
      supabase as never,
    ).createProfile('u1', { full_name: 'A', email: 'a@b.c' } as never);
    expect(hired.access_granted).toBe(false);
    const roles = prisma.user_roles as Record<string, jest.Mock>;
    expect(
      [roles.create, roles.createMany, roles.upsert].every(
        (m) => m.mock.calls.length === 0,
      ),
    ).toBe(true);

    const here = grant({ principal_id: TEACHER });
    const store = new MemoryGrantStore([here]);
    const exit = exitPrisma(store);
    const fence = fenceFor(exit, new Date(NOW.getTime() + HOUR));
    expect(
      (await runExitFence(exit as never, fence, NOW, () => store)).due,
    ).toBe(false);
    expect(here.status).toBe('ACTIVE');
    const due = await runExitFence(
      exit as never,
      { ...fence, effective_at: new Date(NOW.getTime() - 1) },
      NOW,
      () => store,
    );
    expect(due.items.GRANTS).toBe('DONE');
    expect(here.status).toBe('REVOKED');
    expect(store.grants).toHaveLength(1);
  });

  it('BP-GRANT-REVOKE-001 FR-016: revocation removes only the target grant and denies a delayed job, while the principal and other grants remain', async () => {
    const target = grant({
      principal_id: TEACHER,
      operations: ['access.grant.read', OP],
    });
    const unrelated = grant({
      principal_id: TEACHER,
      operations: ['access.exit.fence'],
    });
    const admin = adminGrant();
    admin.operations.push(OP);
    const store = new MemoryGrantStore([admin, target, unrelated]);
    const svc = transitionHarness(store);
    const job = {
      path: 'job' as const,
      tenantId: T1,
      organizationId: SCHOOL_A,
      principalId: TEACHER,
      operationId: OP,
      initiatedAt: new Date(0),
    };
    expect((await recheckDelayedWork(store, job, NOW)).outcome).toBe('PROCEED');
    const revoked = await svc.revoke(actor(), target.id, {
      intent_id: randomUUID(),
      expected_version: 1,
    });
    expect(revoked.status).toBe('REVOKED');
    expect(liveFor(store, TEACHER).map((g) => g.id)).toEqual([unrelated.id]);
    expect(store.grants).toHaveLength(3);
    expect((await recheckDelayedWork(store, job, NOW)).outcome).toBe('DENY');
    await expect(
      svc.revoke(actor(), target.id, {
        intent_id: randomUUID(),
        expected_version: 1,
      }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.VERSION_CONFLICT' });
    for (const path of ['replay', 'event', 'file'] as const) {
      expect(
        (await recheckDelayedWork(store, { ...job, path }, NOW)).outcome,
      ).toBe('DENY');
    }
    const staleToken = guardFor(store, TEACHER);
    await expect(staleToken()).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      svc.reinstate(actor(), target.id, {
        intent_id: randomUUID(),
        expected_version: 2,
        grantor_authority_stamp: '0'.repeat(64),
      }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.STALE_GRANTOR' });
    const { authorityStamp } = await issueHarness(store).service.delegableSet(
      actor(),
      'SCHOOL',
      SCHOOL_A,
      store,
    );
    await expect(
      svc.reinstate(actor(), target.id, {
        intent_id: randomUUID(),
        expected_version: 1,
        grantor_authority_stamp: authorityStamp,
      }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.VERSION_CONFLICT' });
    expect(liveFor(store, TEACHER).map((g) => g.id)).toEqual([unrelated.id]);
  });

  it('BP-GRANT-REVOKE-001 FR-017: at exit the access goes while payslip access stays and each work item reports its own state', async () => {
    const mixed = grant({
      principal_id: TEACHER,
      operations: ['access.grant.read', 'payroll.payslip.read-own'],
    });
    const store = new MemoryGrantStore([mixed]);
    const exit = exitPrisma(store);
    const fence = fenceFor(exit, new Date(NOW.getTime() - 1));
    const result = await runExitFence(exit as never, fence, NOW, () => store);
    const live = liveFor(store, TEACHER, new Date(NOW.getTime() + 1));
    expect(live.flatMap((g) => g.operations)).toEqual([
      'payroll.payslip.read-own',
    ]);
    expect(mixed.status).toBe('SUPERSEDED');
    expect(result.items).toEqual(
      expect.objectContaining({
        GRANTS: 'DONE',
        ASSETS: 'OPEN_ELSEWHERE',
        HANDOVER: 'OPEN_ELSEWHERE',
        RETENTION: 'OPEN_ELSEWHERE',
        PAYROLL_RECOVERY: 'PRESERVED',
      }),
    );
  });

  it('BP-GRANT-REVOKE-001 FR-018: after revocation the server read and an offline replay are both denied and a live grant is still allowed', async () => {
    const live = grant({
      principal_id: TEACHER,
      operations: ['access.grant.read'],
    });
    const store = new MemoryGrantStore([adminGrant(), live]);
    await expect(guardFor(store, TEACHER)()).resolves.toBe(true);
    await transitionHarness(store).revoke(actor(), live.id, {
      intent_id: randomUUID(),
      expected_version: 1,
    });
    await expect(guardFor(store, TEACHER)()).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    const replay = await recheckDelayedWork(
      store,
      {
        path: 'replay',
        tenantId: T1,
        organizationId: SCHOOL_A,
        principalId: TEACHER,
        operationId: 'access.grant.read',
        initiatedAt: NOW,
      },
      NOW,
    );
    expect(replay.outcome).toBe('DENY');
    for (const path of ['event', 'file', 'job'] as const) {
      const r = await recheckDelayedWork(
        store,
        {
          path,
          tenantId: T1,
          organizationId: SCHOOL_A,
          principalId: TEACHER,
          operationId: 'access.grant.read',
          initiatedAt: NOW,
        },
        NOW,
      );
      expect(r.outcome).toBe('DENY');
    }
  });
});

// The staff import row needs a configured portal address (root hook).
beforeEach(() => {
  process.env.FRONTEND_URL = 'https://portal.example.test';
});
