import { ForbiddenException } from '@nestjs/common';
import {
  AUTHORITY_PATHS,
  PRINCIPAL_OPERATION_METADATA,
  type PrincipalOperationMetadata,
} from '../common/capabilities/principal-capabilities.capabilities';
import { recheckDelayedWork } from '../common/graph-principal-capabilities-policy-helper';
import { PrincipalCapabilityGuard } from './principal-capabilities.guard';
import { issueHarness } from './principal-capabilities.issue.spec-helper';
import {
  ADMIN,
  HOUR,
  MemoryGrantStore,
  NOW,
  OTHER,
  SCHOOL_A,
  SCHOOL_B,
  T1,
  T2,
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
import { findRecentSessionReauthProof } from './session-reauth-proof.helper';

/**
 * Real PrincipalCapabilityGuard over the real Prisma grant-store adapter. Only
 * the database is a double: it returns every row it holds and lets the policy
 * apply tenant, subject, school, window, status and operation predicates.
 */
function prismaHolding(rows: () => GrantRecord[]) {
  return {
    access_grants: { findMany: jest.fn(() => Promise.resolve(rows())) },
  };
}

function guardFor(
  operationId: string,
  rows: () => GrantRecord[],
  scope: 'query' | 'body' = 'query',
) {
  const prisma = prismaHolding(rows);
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue({ operationId, scope }),
  };
  const guard = new PrincipalCapabilityGuard(
    reflector as never,
    prisma as never,
  );
  const call = (
    user: Record<string, unknown>,
    organizationId: string | null = SCHOOL_A,
  ) =>
    guard.canActivate({
      getHandler: () => 'h',
      getClass: () => 'c',
      switchToHttp: () => ({
        getRequest: () => ({
          user,
          query: { organization_id: organizationId },
          body: { organization_id: organizationId },
        }),
      }),
    } as never);
  return { call, prisma };
}

const claimsOf = (extra: Record<string, unknown> = {}) => ({
  sub: ADMIN,
  tenant_id: T1,
  ...extra,
});
const LABELS = ['owner', 'platform_admin', 'principal', 'nurse', 'admin'];

const ALL_PATHS: PrincipalOperationMetadata = {
  operationId: 'x',
  scope: 'SCHOOL',
  relationship: 'NONE',
  purpose: 'NONE',
  time: 'GRANT_WINDOW',
  mfa: 'NONE',
  duty: 'NONE',
  delegable: true,
  paths: AUTHORITY_PATHS,
};
const registerOp = (
  id: string,
  overrides: Partial<PrincipalOperationMetadata> = {},
) => {
  PRINCIPAL_OPERATION_METADATA[id] = {
    ...ALL_PATHS,
    ...overrides,
    operationId: id,
  };
};

beforeEach(() =>
  (findRecentSessionReauthProof as jest.Mock).mockResolvedValue(null),
);

describe('BP-BLUEPRINT-0128-001 FR-001 role labels never create universal authority', () => {
  it.each(LABELS)(
    'BP-BLUEPRINT-0128-001 FR-001: a %s label with no grant is denied by the real guard',
    async (label) => {
      const { call } = guardFor('access.grant.read', () => []);
      await expect(
        call(
          claimsOf({
            role: label,
            roles: [label],
            app_metadata: { role: label },
          }),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    },
  );

  it.each([['*'], ['access.*'], ['owner'], ['platform_admin']])(
    'BP-BLUEPRINT-0128-001 FR-001: a grant listing %j is not authority, while the exact operation is',
    async (...ops) => {
      const wild = guardFor('access.grant.read', () => [
        grant({ operations: ops }),
      ]);
      await expect(
        wild.call(claimsOf({ role: 'owner' })),
      ).rejects.toBeInstanceOf(ForbiddenException);
      const exact = guardFor('access.grant.read', () => [
        grant({ operations: ['access.grant.read'] }),
      ]);
      await expect(exact.call(claimsOf())).resolves.toBe(true);
    },
  );

  it('BP-BLUEPRINT-0128-001 FR-001: the service refuses to store a wildcard or label as an operation', async () => {
    const store = new MemoryGrantStore([adminGrant()]);
    const { issue } = issueHarness(store);
    for (const op of ['*', 'access.*', 'platform_admin']) {
      await expect(issue({ operations: [op] })).rejects.toMatchObject({
        code: 'ACCESS.OPERATION.UNKNOWN',
      });
    }
    expect(store.grants).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0128-001 FR-001: authority is bounded by effective dates in the grant', async () => {
    const ended = guardFor('access.grant.read', () => [
      grant({ effective_to: new Date(Date.now() - HOUR) }),
    ]);
    await expect(ended.call(claimsOf())).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    const future = guardFor('access.grant.read', () => [
      grant({ effective_from: new Date(Date.now() + HOUR) }),
    ]);
    await expect(future.call(claimsOf())).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});

describe('BP-BLUEPRINT-0128-001 FR-002 high-rank labels without exact grants deny', () => {
  const high = claimsOf({
    role: 'platform_admin',
    roles: ['owner', 'platform_admin'],
  });

  it('BP-BLUEPRINT-0128-001 FR-002: a platform-admin label with a grant at the sibling school is denied here', async () => {
    const sibling = guardFor('access.grant.read', () => [
      grant({ organization_id: SCHOOL_B }),
    ]);
    await expect(sibling.call(high, SCHOOL_A)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(sibling.call(high, SCHOOL_B)).resolves.toBe(true);
  });

  it('BP-BLUEPRINT-0128-001 FR-002: a grant held in another tenant never opens this tenant', async () => {
    const foreign = guardFor('access.grant.read', () => [
      grant({ tenant_id: T2 }),
    ]);
    await expect(foreign.call(high)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('BP-BLUEPRINT-0128-001 FR-002: a tenant-wide grant does not stand in for a school operation', async () => {
    const wide = guardFor('access.grant.read', () => [
      grant({ scope_kind: 'TENANT', organization_id: null }),
    ]);
    await expect(wide.call(high)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('BP-BLUEPRINT-0128-001 FR-002: a school operation without a school denies instead of falling back to tenant', async () => {
    const none = guardFor('access.grant.read', () => [grant()]);
    await expect(none.call(high, null)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('BP-BLUEPRINT-0128-001 FR-002: an owner-labelled actor cannot discover a school or issue without authority', async () => {
    const store = new MemoryGrantStore([]);
    const { service, issue } = issueHarness(store);
    await expect(
      service.delegableSet(
        actor({ principalId: ADMIN }),
        'SCHOOL',
        SCHOOL_A,
        store,
      ),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.NOT_FOUND' });
    await expect(issue()).rejects.toMatchObject({
      code: 'ACCESS.GRANT.NOT_FOUND',
    });
    expect(store.grants).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0128-001 FR-002: a forbidden purpose holds against a matching grant on a delayed path', async () => {
    registerOp('test.req.purpose', { purpose: 'REQUIRED' });
    try {
      const store = new MemoryGrantStore([
        grant({
          operations: ['test.req.purpose'],
          forbidden_purposes: ['safeguarding'],
        }),
      ]);
      const work = {
        path: 'job' as const,
        tenantId: T1,
        organizationId: SCHOOL_A,
        principalId: ADMIN,
        operationId: 'test.req.purpose',
        initiatedAt: NOW,
      };
      const denied = await recheckDelayedWork(
        store,
        { ...work, purpose: 'safeguarding' },
        NOW,
      );
      expect(denied.decision).toMatchObject({
        allowed: false,
        reason: 'PURPOSE_FORBIDDEN',
      });
      expect(
        (await recheckDelayedWork(store, { ...work, purpose: 'teaching' }, NOW))
          .outcome,
      ).toBe('PROCEED');
    } finally {
      delete PRINCIPAL_OPERATION_METADATA['test.req.purpose'];
    }
  });
});

describe('BP-BLUEPRINT-0135-001 FR-003 direct and asynchronous paths authorize identically', () => {
  const OP = 'test.req.every_path';
  beforeAll(() => registerOp(OP));
  afterAll(() => delete PRINCIPAL_OPERATION_METADATA[OP]);
  const delayed = AUTHORITY_PATHS.filter((p) => p !== 'request') as Exclude<
    (typeof AUTHORITY_PATHS)[number],
    'request'
  >[];
  const work = (path: (typeof delayed)[number]) => ({
    path,
    tenantId: T1,
    organizationId: SCHOOL_A,
    principalId: ADMIN,
    operationId: OP,
    initiatedAt: NOW,
  });

  it.each(delayed)(
    'BP-BLUEPRINT-0135-001 FR-003: %s allows the scoped counterpart and denies after revocation',
    async (path) => {
      const live = grant({ operations: [OP] });
      const store = new MemoryGrantStore([live]);
      expect((await recheckDelayedWork(store, work(path), NOW)).outcome).toBe(
        'PROCEED',
      );
      live.status = 'REVOKED';
      const after = await recheckDelayedWork(store, work(path), NOW);
      expect(after).toMatchObject({
        outcome: 'DENY',
        decision: { allowed: false, reason: 'NO_GRANT' },
      });
    },
  );

  it('BP-BLUEPRINT-0135-001 FR-003: the request path through the guard gives the same allow and deny', async () => {
    const live = grant({ operations: [OP] });
    const { call } = guardFor(OP, () => [live]);
    await expect(call(claimsOf())).resolves.toBe(true);
    live.status = 'REVOKED';
    await expect(call(claimsOf())).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('BP-BLUEPRINT-0135-001 FR-003: a sibling-school delayed counterpart is denied while the right school proceeds', async () => {
    const store = new MemoryGrantStore([grant({ operations: [OP] })]);
    const wrong = await recheckDelayedWork(
      store,
      { ...work('export'), organizationId: SCHOOL_B },
      NOW,
    );
    expect(wrong.outcome).toBe('DENY');
    expect((await recheckDelayedWork(store, work('export'), NOW)).outcome).toBe(
      'PROCEED',
    );
  });

  it('BP-BLUEPRINT-0135-001 FR-003: a path the operation does not declare is denied on the real catalogue', async () => {
    const store = new MemoryGrantStore([
      grant({ operations: ['access.exit.fence'], mfa_condition: 'NONE' }),
    ]);
    const base = {
      ...work('job'),
      operationId: 'access.exit.fence',
      mfaVerified: true,
    };
    expect((await recheckDelayedWork(store, base, NOW)).outcome).toBe(
      'PROCEED',
    );
    const undeclared = await recheckDelayedWork(
      store,
      { ...base, path: 'export' },
      NOW,
    );
    expect(undeclared.decision).toMatchObject({
      allowed: false,
      reason: 'PATH_NOT_DECLARED',
    });
  });
});

describe('BP-BLUEPRINT-0135-001 FR-004 no stored authority at a later boundary', () => {
  const OP = 'test.req.retained';
  beforeAll(() => registerOp(OP));
  afterAll(() => delete PRINCIPAL_OPERATION_METADATA[OP]);

  it('BP-BLUEPRINT-0135-001 FR-004: token claims and a cached allow never stand in for a missing grant', async () => {
    const stale = claimsOf({
      role: 'owner',
      roles: ['owner'],
      permissions: [OP],
      capabilities: ['*'],
      authz: { allowed: true, operationId: OP, grantId: 'cached' },
    });
    const { call } = guardFor(OP, () => []);
    await expect(call(stale)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('BP-BLUEPRINT-0135-001 FR-004: the same caller flips from allow to deny when the grant is revoked, each call re-reading', async () => {
    const g = grant({ operations: [OP] });
    const { call, prisma } = guardFor(OP, () => [g]);
    await expect(call(claimsOf())).resolves.toBe(true);
    g.status = 'REVOKED';
    await expect(call(claimsOf())).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.access_grants.findMany).toHaveBeenCalledTimes(2);
  });

  it('BP-BLUEPRINT-0135-001 FR-004: a retained payload from enqueue time cannot supply authority after the grant expired', async () => {
    const g = grant({
      operations: [OP],
      effective_to: new Date(NOW.getTime() + HOUR),
    });
    const store = new MemoryGrantStore([g]);
    const queued = {
      path: 'job' as const,
      tenantId: T1,
      organizationId: SCHOOL_A,
      principalId: ADMIN,
      operationId: OP,
      initiatedAt: NOW,
      carriedAuthority: { allowed: true, grantId: g.id, token: 'old-jwt' },
    };
    expect((await recheckDelayedWork(store, queued, NOW)).outcome).toBe(
      'PROCEED',
    );
    expect(
      (
        await recheckDelayedWork(
          store,
          queued,
          new Date(NOW.getTime() + 2 * HOUR),
        )
      ).outcome,
    ).toBe('DENY');
  });

  it('BP-BLUEPRINT-0135-001 FR-004: an unreachable grant store fails closed rather than allowing', async () => {
    const store = new MemoryGrantStore();
    jest.spyOn(store, 'findLiveGrants').mockRejectedValue(new Error('db down'));
    await expect(
      recheckDelayedWork(
        store,
        {
          path: 'job',
          tenantId: T1,
          organizationId: SCHOOL_A,
          principalId: ADMIN,
          operationId: OP,
          initiatedAt: NOW,
        },
        NOW,
      ),
    ).rejects.toThrow('db down');
  });
});

describe('BP-BLUEPRINT-0138-001 FR-005 missing authorization metadata fails closed', () => {
  const OP = 'test.req.conditions';
  const FULL = {
    relationship: 'REQUIRED',
    purpose: 'REQUIRED',
    mfa: 'REQUIRED',
    duty: 'DISTINCT_PRINCIPAL',
  } as const;
  const ctx = {
    purpose: 'teaching',
    mfaVerified: true,
    relationshipVerified: true,
    counterpartPrincipalId: OTHER,
  };
  const delayedWork = (extra: Record<string, unknown> = {}) => ({
    path: 'job' as const,
    tenantId: T1,
    organizationId: SCHOOL_A,
    principalId: ADMIN,
    operationId: OP,
    initiatedAt: NOW,
    ...ctx,
    ...extra,
  });
  afterEach(() => delete PRINCIPAL_OPERATION_METADATA[OP]);

  it('BP-BLUEPRINT-0138-001 FR-005: the fully satisfied operation is the authorized counterpart', async () => {
    registerOp(OP, FULL);
    const store = new MemoryGrantStore([
      grant({ operations: [OP], mfa_condition: 'REQUIRED' }),
    ]);
    expect((await recheckDelayedWork(store, delayedWork(), NOW)).outcome).toBe(
      'PROCEED',
    );
  });

  it.each([
    'relationship',
    'purpose',
    'time',
    'mfa',
    'duty',
    'scope',
    'paths',
    'delegable',
  ])(
    'BP-BLUEPRINT-0138-001 FR-005: removing the %s declaration denies on the guard and a delayed path',
    async (key) => {
      registerOp(OP, FULL);
      delete (
        PRINCIPAL_OPERATION_METADATA[OP] as unknown as Record<string, unknown>
      )[key];
      const rows = [grant({ operations: [OP] })];
      const direct = guardFor(OP, () => rows);
      await expect(
        direct.call(claimsOf({ role: 'admin' })),
      ).rejects.toBeInstanceOf(ForbiddenException);
      const later = await recheckDelayedWork(
        new MemoryGrantStore(rows),
        delayedWork(),
        NOW,
      );
      expect(later.decision).toMatchObject({
        allowed: false,
        reason: 'METADATA_INCOMPLETE',
      });
    },
  );

  it.each([
    ['relationship', { relationshipVerified: false }, 'RELATIONSHIP_REQUIRED'],
    ['purpose', { purpose: null }, 'PURPOSE_REQUIRED'],
    ['mfa', { mfaVerified: false }, 'MFA_REQUIRED'],
    ['duty', { counterpartPrincipalId: ADMIN }, 'DUTY_CONFLICT'],
  ])(
    'BP-BLUEPRINT-0138-001 FR-005: an unmet %s condition denies, never falling back to rank',
    async (_n, extra, reason) => {
      registerOp(OP, FULL);
      const store = new MemoryGrantStore([adminGrant({ operations: [OP] })]);
      expect(
        (await recheckDelayedWork(store, delayedWork(extra), NOW)).decision,
      ).toMatchObject({ allowed: false, reason });
    },
  );

  it('BP-BLUEPRINT-0138-001 FR-005: an unregistered operation id is refused by the guard', async () => {
    const { call } = guardFor('test.req.not_registered', () => [
      grant({ operations: ['test.req.not_registered'] }),
    ]);
    await expect(call(claimsOf())).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('BP-BLUEPRINT-0138-001 FR-005: a step-up operation denies without a fresh proof and allows with one', async () => {
    const rows = [
      grant({ operations: ['access.grant.issue'], mfa_condition: 'NONE' }),
    ];
    const { call } = guardFor('access.grant.issue', () => rows, 'body');
    await expect(call(claimsOf({ sessionId: 's1' }))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    (findRecentSessionReauthProof as jest.Mock).mockResolvedValue({
      id: 'proof',
    });
    await expect(call(claimsOf({ sessionId: 's1' }))).resolves.toBe(true);
  });
});

describe('BP-BLUEPRINT-0142-001 FR-006 adverse fixtures prove each live check matters', () => {
  pinClockToNow();
  const OP = 'test.req.adverse';
  beforeAll(() =>
    registerOp(OP, { mfa: 'REQUIRED', paths: ['request', 'job', 'export'] }),
  );
  afterAll(() => delete PRINCIPAL_OPERATION_METADATA[OP]);

  const authorized = () => grant({ operations: [OP] });
  const adverse: [string, () => GrantRecord][] = [
    ['capability', () => grant({ operations: ['access.grant.read'] })],
    [
      'school scope',
      () => grant({ operations: [OP], organization_id: SCHOOL_B }),
    ],
    ['tenant scope', () => grant({ operations: [OP], tenant_id: T2 })],
    ['subject', () => grant({ operations: [OP], principal_id: TEACHER })],
    [
      'expiry',
      () =>
        grant({
          operations: [OP],
          effective_to: new Date(NOW.getTime() - HOUR),
        }),
    ],
    [
      'start',
      () =>
        grant({
          operations: [OP],
          effective_from: new Date(NOW.getTime() + HOUR),
        }),
    ],
    ['revocation', () => grant({ operations: [OP], status: 'REVOKED' })],
  ];

  describe('direct path (guard, mfa step-up proven)', () => {
    beforeEach(() =>
      (findRecentSessionReauthProof as jest.Mock).mockResolvedValue({
        id: 'proof',
      }),
    );
    it('BP-BLUEPRINT-0142-001 FR-006: the authorized fixture succeeds', async () => {
      await expect(
        guardFor(OP, () => [authorized()]).call(claimsOf({ sessionId: 's' })),
      ).resolves.toBe(true);
    });
    it.each(adverse)(
      'BP-BLUEPRINT-0142-001 FR-006: a fixture differing only in %s is denied',
      async (_n, build) => {
        await expect(
          guardFor(OP, () => [build()]).call(claimsOf({ sessionId: 's' })),
        ).rejects.toBeInstanceOf(ForbiddenException);
      },
    );
    it('BP-BLUEPRINT-0142-001 FR-006: dropping only the step-up proof turns the authorized fixture into a denial', async () => {
      (findRecentSessionReauthProof as jest.Mock).mockResolvedValue(null);
      await expect(
        guardFor(OP, () => [authorized()]).call(claimsOf({ sessionId: 's' })),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe.each(['job', 'export'] as const)(
    '%s path (delayed re-check)',
    (path) => {
      const work = (extra: Record<string, unknown> = {}) => ({
        path,
        tenantId: T1,
        organizationId: SCHOOL_A,
        principalId: ADMIN,
        operationId: OP,
        initiatedAt: NOW,
        mfaVerified: true,
        ...extra,
      });
      it('BP-BLUEPRINT-0142-001 FR-006: the authorized fixture proceeds', async () => {
        expect(
          (
            await recheckDelayedWork(
              new MemoryGrantStore([authorized()]),
              work(),
              NOW,
            )
          ).outcome,
        ).toBe('PROCEED');
      });
      it.each(adverse)(
        'BP-BLUEPRINT-0142-001 FR-006: a fixture differing only in %s is denied',
        async (_n, build) => {
          expect(
            (
              await recheckDelayedWork(
                new MemoryGrantStore([build()]),
                work(),
                NOW,
              )
            ).outcome,
          ).toBe('DENY');
        },
      );
      it('BP-BLUEPRINT-0142-001 FR-006: dropping only the elevation turns the authorized fixture into a denial', async () => {
        const out = await recheckDelayedWork(
          new MemoryGrantStore([authorized()]),
          work({ mfaVerified: false }),
          NOW,
        );
        expect(out.decision).toMatchObject({
          allowed: false,
          reason: 'MFA_REQUIRED',
        });
      });
    },
  );
});
