import { randomUUID } from 'node:crypto';
import { ForbiddenException } from '@nestjs/common';
import {
  AUTHORITY_PATHS,
  PRINCIPAL_OPERATION_METADATA,
} from '../common/capabilities/principal-capabilities.capabilities';
import { recheckDelayedWork } from '../common/graph-principal-capabilities-policy-helper';
import { PrincipalCapabilityGuard } from './principal-capabilities.guard';
import { transitionHarness } from './principal-capabilities.issue.spec-helper';
import {
  HOUR,
  MemoryGrantStore,
  NOW,
  SCHOOL_A,
  SCHOOL_B,
  T1,
  TEACHER,
  actor,
  adminGrant,
  grant,
  pinClockToNow,
} from './principal-capabilities.spec-helper';
import { type GrantRecord } from './principal-grant.store';

jest.mock('./session-reauth-proof.helper', () => ({
  findRecentSessionReauthProof: jest.fn(),
}));

const KEEP = 'test.narrow.kept';
const DROP = 'test.narrow.dropped';

const guardFor = (
  rows: () => GrantRecord[],
  operationId = 'access.grant.read',
) => {
  const prisma = {
    access_grants: { findMany: jest.fn(() => Promise.resolve(rows())) },
  };
  const reflector = {
    getAllAndOverride: jest
      .fn()
      .mockReturnValue({ operationId, scope: 'query' }),
  };
  const guard = new PrincipalCapabilityGuard(
    reflector as never,
    prisma as never,
  );
  return (
    principalId: string,
    organizationId: string,
    extra: Record<string, unknown> = {},
  ) =>
    guard.canActivate({
      getHandler: () => 'h',
      getClass: () => 'c',
      switchToHttp: () => ({
        getRequest: () => ({
          user: { sub: principalId, tenant_id: T1, ...extra },
          query: { organization_id: organizationId },
          body: {},
        }),
      }),
    } as never);
};

describe('BP-GRANT-NARROW-001 FR-014 narrowing at an effective boundary', () => {
  pinClockToNow();
  beforeAll(() => {
    for (const operationId of [KEEP, DROP]) {
      PRINCIPAL_OPERATION_METADATA[operationId] = {
        operationId,
        scope: 'SCHOOL',
        relationship: 'NONE',
        purpose: 'NONE',
        time: 'GRANT_WINDOW',
        mfa: 'NONE',
        duty: 'NONE',
        delegable: true,
        paths: AUTHORITY_PATHS,
      };
    }
  });
  afterAll(() => {
    delete PRINCIPAL_OPERATION_METADATA[KEEP];
    delete PRINCIPAL_OPERATION_METADATA[DROP];
  });

  const setup = () => {
    const target = grant({ principal_id: TEACHER, operations: [KEEP, DROP] });
    const store = new MemoryGrantStore([
      adminGrant({
        operations: ['access.grant.narrow', 'access.grant.issue', KEEP, DROP],
      }),
      target,
    ]);
    const transitions = transitionHarness(store);
    const narrow = (effectiveAt: Date | undefined, who = actor()) =>
      transitions.narrow(who, target.id, {
        intent_id: randomUUID(),
        expected_version: 1,
        operations: [KEEP],
        ...(effectiveAt ? { effective_at: effectiveAt.toISOString() } : {}),
      } as never);
    const work = (
      operationId: string,
      extra: Record<string, unknown> = {},
    ) => ({
      path: 'job' as const,
      tenantId: T1,
      organizationId: SCHOOL_A,
      principalId: TEACHER,
      operationId,
      initiatedAt: NOW,
      ...extra,
    });
    return { target, store, narrow, work };
  };

  it('BP-GRANT-NARROW-001 FR-014: the service narrows one grant at a future boundary, keeping the old version and its history', async () => {
    const { target, store, narrow, work } = setup();
    const boundary = new Date(NOW.getTime() + HOUR);
    const next = await narrow(boundary);
    expect(next).toMatchObject({
      parent_grant_id: target.id,
      operations: [KEEP],
      effective_from: boundary,
      version: 2,
    });
    expect(target.effective_to).toEqual(boundary);
    expect(store.grants.filter((g) => g.principal_id === TEACHER)).toHaveLength(
      2,
    );
    expect(store.events).toEqual([
      expect.objectContaining({
        kind: 'NARROWED',
        from_version: 1,
        to_version: 2,
        actor_id: actor().principalId,
      }),
    ]);
    expect((await recheckDelayedWork(store, work(DROP), NOW)).outcome).toBe(
      'PROCEED',
    );
    const after = new Date(boundary.getTime() + 1);
    expect((await recheckDelayedWork(store, work(DROP), after)).outcome).toBe(
      'DENY',
    );
    expect((await recheckDelayedWork(store, work(KEEP), after)).outcome).toBe(
      'PROCEED',
    );
  });

  it.each(['replay', 'event', 'export', 'file', 'job'] as const)(
    'BP-GRANT-NARROW-001 FR-014: %s work crossing the boundary observes the narrower scope',
    async (path) => {
      const { store, narrow, work } = setup();
      const boundary = new Date(NOW.getTime() + HOUR);
      await narrow(boundary);
      const queuedBefore = work(DROP, { path });
      expect((await recheckDelayedWork(store, queuedBefore, NOW)).outcome).toBe(
        'PROCEED',
      );
      const crossing = new Date(boundary.getTime() + 1);
      expect(
        (await recheckDelayedWork(store, queuedBefore, crossing)).outcome,
      ).toBe('DENY');
      expect(
        (await recheckDelayedWork(store, work(KEEP, { path }), crossing))
          .outcome,
      ).toBe('PROCEED');
    },
  );

  it('BP-GRANT-NARROW-001 FR-014: a direct request after the boundary is denied for the removed operation by the real guard', async () => {
    const { store, narrow } = setup();
    await narrow(undefined);
    const rows = () => store.grants.filter((g) => g.principal_id === TEACHER);
    await expect(guardFor(rows, KEEP)(TEACHER, SCHOOL_A)).resolves.toBe(true);
    await expect(
      guardFor(rows, DROP)(TEACHER, SCHOOL_A),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('BP-GRANT-NARROW-001 FR-014: an external effect already initiated enters restricted reconciliation, new work is denied', async () => {
    const { store, narrow, work } = setup();
    await narrow(NOW);
    const later = new Date(NOW.getTime() + 1);
    const started = await recheckDelayedWork(
      store,
      work(DROP, { path: 'provider_effect', externalEffectInitiated: true }),
      later,
    );
    expect(started.outcome).toBe('RECONCILE');
    const fresh = await recheckDelayedWork(
      store,
      work(DROP, { path: 'provider_effect' }),
      later,
    );
    expect(fresh.outcome).toBe('DENY');
  });

  it('BP-GRANT-NARROW-001 FR-014: widening, no-change and self-narrowing are refused and change nothing', async () => {
    const { target, store, narrow } = setup();
    const transitions = transitionHarness(store);
    const base = { intent_id: randomUUID(), expected_version: 1 };
    await expect(
      transitions.narrow(actor(), target.id, {
        ...base,
        operations: [KEEP, DROP, 'access.grant.read'],
      } as never),
    ).rejects.toThrow();
    await expect(
      transitions.narrow(actor(), target.id, { ...base } as never),
    ).rejects.toThrow();
    expect(store.grants).toHaveLength(2);
    expect(store.events).toHaveLength(0);
    await expect(
      narrow(undefined, actor({ principalId: TEACHER })),
    ).rejects.toThrow();
    expect(target.operations).toEqual([KEEP, DROP]);
  });

  it('BP-GRANT-NARROW-001 FR-014: a narrower in a sibling school is not disclosed and changes nothing', async () => {
    const other = grant({
      principal_id: TEACHER,
      organization_id: SCHOOL_B,
      operations: [KEEP],
    });
    const store = new MemoryGrantStore([
      adminGrant({
        operations: ['access.grant.narrow', 'access.grant.issue', KEEP],
      }),
      other,
    ]);
    await expect(
      transitionHarness(store).narrow(actor(), other.id, {
        intent_id: randomUUID(),
        expected_version: 1,
        effective_to: new Date(NOW.getTime() + HOUR).toISOString(),
      } as never),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.NOT_FOUND' });
    expect(other.effective_to).toBeNull();
  });
});

describe('BP-GRANT-NARROW-001 FR-015 expiry and school scope beat any title', () => {
  const titles = {
    role: 'platform_admin',
    roles: ['owner', 'platform_admin', 'principal'],
  };
  const expired = () => grant({ effective_to: new Date(Date.now() - HOUR) });

  it('BP-GRANT-NARROW-001 FR-015: a high-rank title with only an expired grant is denied', async () => {
    await expect(
      guardFor(() => [expired()])(grant().principal_id, SCHOOL_A, titles),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('BP-GRANT-NARROW-001 FR-015: a high-rank title with a grant at another school is denied here and allowed there', async () => {
    const check = guardFor(() => [grant({ organization_id: SCHOOL_B })]);
    const holder = grant().principal_id;
    await expect(check(holder, SCHOOL_A, titles)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(check(holder, SCHOOL_B, titles)).resolves.toBe(true);
  });

  it('BP-GRANT-NARROW-001 FR-015: a valid scoped low-rank capability succeeds with no wildcard involved', async () => {
    const g = grant({
      principal_id: TEACHER,
      operations: ['access.grant.read'],
    });
    await expect(
      guardFor(() => [g])(TEACHER, SCHOOL_A, { role: 'teacher' }),
    ).resolves.toBe(true);
    expect(g.operations).not.toContain('*');
  });

  it('BP-GRANT-NARROW-001 FR-015: the title denies and the low-rank capability allows on the same school in one store', async () => {
    const lowRank = grant({
      principal_id: TEACHER,
      operations: ['access.grant.read'],
    });
    const titleHolder = grant({ effective_to: new Date(Date.now() - HOUR) });
    const check = guardFor(() => [lowRank, titleHolder]);
    await expect(check(TEACHER, SCHOOL_A, { role: 'teacher' })).resolves.toBe(
      true,
    );
    await expect(
      check(titleHolder.principal_id, SCHOOL_A, titles),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
