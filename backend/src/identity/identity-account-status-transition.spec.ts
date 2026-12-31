import { ConflictException, ForbiddenException } from '@nestjs/common';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { revokeAllUserSessions } from '../auth/session-tracking.helper';
import { recordProviderRevokeOwed } from '../auth/provider-session-revoke-owed.helper';
import { assertOwnerRemainsAfterUserRemoval } from '../auth/tenant-owner-continuity.guard';
import { rolesGrantIdentityCapability } from '../common/capabilities/identity.capabilities';
import { bumpPrincipalAuthority } from '../tenancy-lifecycle/authority-generation-bump.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { asPrisma } from '../common/testing/in-memory-where';
import { IdentityAccountService } from './identity-account.service';
import {
  ACCOUNT_STATUS_CUSTODY,
  ACCOUNT_STATUS_EDGES,
  type AccountStatusCustody,
  type AccountStatusEdges,
} from './identity-account-status-edges.token';
import {
  ACCOUNT_STATUSES,
  ALLOWED_STATUS_EDGES,
  type AccountStatus,
} from './identity-account-status.rules';
import {
  ACTOR,
  BYSTANDER,
  FOREIGN,
  S1,
  S2,
  SUBJECT,
  T1,
  T2,
  REASONS,
  baseWorld,
  body,
  grant,
  request,
  role,
  service,
  statusOf,
  statusWorld,
  type World,
} from './identity-account-status.spec-helper';
import { IdentityModule } from './identity.module';

// Feature 21 FR-016 / US-21.5: the effect of an allowed account status edge
// (docs/evidence/account-status-effects-spec.md, AC1 to AC11). The release
// gate and the capability grant are both closed in production, so they are
// opened here; the session, outbox, authority and owner helpers are the real
// product helpers' contracts, replaced by spies (the PGlite proof runs them).
jest.mock('./identity-requirement-gate', () => ({
  ...jest.requireActual<typeof import('./identity-requirement-gate')>(
    './identity-requirement-gate',
  ),
  assertRequirementAdmitted: jest.fn(),
}));
jest.mock('../common/capabilities/identity.capabilities', () => ({
  assertIdentityCapability: jest.fn(),
  rolesGrantIdentityCapability: jest.fn(),
}));
jest.mock('../auth/session-tracking.helper', () => ({
  revokeAllUserSessions: jest.fn(),
}));
jest.mock('../auth/provider-session-revoke-owed.helper', () => ({
  recordProviderRevokeOwed: jest.fn(),
}));
jest.mock('../auth/tenant-owner-continuity.guard', () => ({
  assertOwnerRemainsAfterUserRemoval: jest.fn(),
}));
jest.mock('../tenancy-lifecycle/authority-generation-bump.helper', () => ({
  bumpPrincipalAuthority: jest.fn(),
}));

const revoke = revokeAllUserSessions as jest.Mock;
const owed = recordProviderRevokeOwed as jest.Mock;
const owner = assertOwnerRemainsAfterUserRemoval as jest.Mock;
const bump = bumpPrincipalAuthority as jest.Mock;

/** A test table: every edge between two different states. */
const EVERY_EDGE: AccountStatusEdges = ACCOUNT_STATUSES.flatMap((from) =>
  ACCOUNT_STATUSES.filter((to) => to !== from).map((to) => [from, to] as const),
);
const ENDS_ACCESS: AccountStatus[] = [
  'restricted',
  'compromised',
  'suspended',
  'closed',
];
const NOT_FOUND = { code: ErrorCode.RESOURCE_NOT_FOUND };
const FORBIDDEN_EDGE = { code: ErrorCode.IDENTITY_STATUS_EDGE_FORBIDDEN };

const withStatus = (status: AccountStatus, id = SUBJECT): World => {
  const data = baseWorld();
  data.profiles.find((p) => p.id === id)!.status = status;
  return data;
};

const untouched = (w: ReturnType<typeof statusWorld>, before: World) => {
  expect(w.data).toEqual(before);
  expect(w.tx.audit_facts.create).not.toHaveBeenCalled();
  expect(revoke).not.toHaveBeenCalled();
  expect(owed).not.toHaveBeenCalled();
  expect(bump).not.toHaveBeenCalled();
};

beforeEach(() => {
  jest.resetAllMocks();
  // The shipped capability table is empty; here every role holds it.
  jest.mocked(rolesGrantIdentityCapability).mockReturnValue(true);
});

describe('AC1 the production binding allows no edge', () => {
  const bound = () => {
    const providers = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      IdentityModule,
    ) as Array<{ provide?: unknown; useValue?: unknown }>;
    return providers.find((p) => p.provide === ACCOUNT_STATUS_EDGES);
  };

  it('binds the reviewed constant, empty and frozen', () => {
    expect(bound()?.useValue).toBe(ALLOWED_STATUS_EDGES);
    expect(ALLOWED_STATUS_EDGES).toHaveLength(0);
    expect(Object.isFrozen(ALLOWED_STATUS_EDGES)).toBe(true);
  });

  it('refuses all thirty-six pairs, routed or not, before any write', async () => {
    let pairs = 0;
    for (const from of ACCOUNT_STATUSES) {
      for (const to of ACCOUNT_STATUSES) {
        const w = statusWorld(withStatus(from));
        const before = structuredClone(w.data);
        const svc = service(
          w,
          bound()?.useValue as AccountStatusEdges | undefined,
        );
        await expect(
          svc.applyStatusTransition(request(), SUBJECT, body(to)),
        ).rejects.toMatchObject(FORBIDDEN_EDGE);
        await expect(
          svc.transitionStatus(request(), SUBJECT, body(to)),
        ).rejects.toMatchObject(FORBIDDEN_EDGE);
        untouched(w, before);
        pairs += 1;
      }
    }
    expect(pairs).toBe(36);
  });
});

describe('AC2 an allowed edge of a test table changes exactly that account', () => {
  const table: AccountStatusEdges = [['active', 'suspended']];

  it('changes the subject only and answers the edge', async () => {
    const w = statusWorld();
    const answer = await service(w, table).applyStatusTransition(
      request(),
      SUBJECT,
      body('suspended'),
    );
    expect(answer).toEqual({
      principal_id: SUBJECT,
      from_status: 'active',
      to_status: 'suspended',
      effective_at: expect.stringMatching(/^\d{4}-\d\d-\d\dT/),
    });
    expect(statusOf(w.data, SUBJECT)).toBe('suspended');
    for (const id of [ACTOR, BYSTANDER, FOREIGN]) {
      expect(statusOf(w.data, id)).toBe('active');
    }
  });

  it('refuses an edge that is not in the table', async () => {
    const w = statusWorld();
    const before = structuredClone(w.data);
    await expect(
      service(w, table).applyStatusTransition(
        request(),
        SUBJECT,
        body('closed'),
      ),
    ).rejects.toMatchObject(FORBIDDEN_EDGE);
    untouched(w, before);
  });

  it.each([
    ['status', { status: 'compromised' }],
    ['tenant', { tenant_id: T2 }],
  ])(
    'writes nothing when the %s changed between the read and the write',
    async (_name, change) => {
      const w = statusWorld();
      const row = w.data.profiles.find((p) => p.id === SUBJECT)!;
      const read = w.tx.profiles.findFirst.getMockImplementation()!;
      w.tx.profiles.findFirst.mockImplementationOnce(async (args) => {
        const seen = await read(args);
        Object.assign(row, change);
        return seen;
      });
      await expect(
        service(w, table).applyStatusTransition(
          request(),
          SUBJECT,
          body('suspended'),
        ),
      ).rejects.toMatchObject({ code: ErrorCode.STALE_VERSION });
      expect(w.data.audit_logs).toEqual([]);
      expect(w.data.notifications).toEqual([]);
      expect(revoke).not.toHaveBeenCalled();
    },
  );
});

describe('AC3 a transition that removes access ends the subject sessions', () => {
  it.each(ENDS_ACCESS)(
    'into %s: cutoff, owed provider revoke and authority bump, subject only',
    async (to) => {
      const w = statusWorld();
      await service(w, EVERY_EDGE).applyStatusTransition(
        request(),
        SUBJECT,
        body(to),
      );
      expect(revoke).toHaveBeenCalledTimes(1);
      expect(revoke).toHaveBeenCalledWith(w.tx, SUBJECT, {
        now: expect.any(Date),
        transactionClient: true,
        custodyActor: 'TENANT_ADMINISTRATOR',
      });
      expect(owed).toHaveBeenCalledWith(w.tx, {
        authUserId: SUBJECT,
        cutoffMs: (revoke.mock.calls[0][2] as { now: Date }).now.getTime(),
        keepSessionId: null,
      });
      expect(bump).toHaveBeenCalledWith(w.tx, {
        tenantId: T1,
        principalId: SUBJECT,
        reason: 'PROFILE_PERMISSION',
        actorUserId: ACTOR,
      });
      expect(w.data.trusted_devices).toEqual([{ user_id: BYSTANDER }]);
    },
  );

  it('takes the intent lock and the membership lock of the subject', async () => {
    const w = statusWorld();
    await service(w, EVERY_EDGE).applyStatusTransition(
      request(),
      SUBJECT,
      body('suspended'),
    );
    const locks = w.tx.$executeRaw.mock.calls.map((call) =>
      JSON.stringify((call as unknown[])[0]),
    );
    const { intent_id } = body('suspended');
    expect(locks[0]).toContain(
      JSON.stringify(
        `identity-account-status:${JSON.stringify([T1, intent_id])}`,
      ).slice(1, -1),
    );
    expect(locks[1]).toContain('brightpath-user-role-membership');
    expect(locks[1]).toContain(`${T1}:${SUBJECT}`);
  });

  it.each(['active', 'pending'] as const)(
    'into %s: no session is ended',
    async (to) => {
      const w = statusWorld(withStatus('suspended'));
      await service(w, EVERY_EDGE).applyStatusTransition(
        request(),
        SUBJECT,
        body(to),
      );
      expect(statusOf(w.data, SUBJECT)).toBe(to);
      expect(revoke).not.toHaveBeenCalled();
      expect(w.data.trusted_devices).toHaveLength(2);
      expect(owed).not.toHaveBeenCalled();
      expect(bump).not.toHaveBeenCalled();
    },
  );

  it('refuses the actor closing their own account and ends no session', async () => {
    const w = statusWorld();
    const before = structuredClone(w.data);
    await expect(
      service(w, EVERY_EDGE).applyStatusTransition(
        request(),
        ACTOR,
        body('closed'),
      ),
    ).rejects.toMatchObject(FORBIDDEN_EDGE);
    untouched(w, before);
  });

  it('rolls the status back when the sessions cannot be ended', async () => {
    const w = statusWorld();
    const before = structuredClone(w.data);
    revoke.mockRejectedValue(new Error('REVOKE_FAILED'));
    await expect(
      service(w, EVERY_EDGE).applyStatusTransition(
        request(),
        SUBJECT,
        body('suspended'),
      ),
    ).rejects.toThrow('REVOKE_FAILED');
    expect(w.data).toEqual(before);
  });
});

describe('AC4 no self-reactivation and no other tenant', () => {
  it.each(['restricted', 'compromised'] as const)(
    'a %s account cannot reactivate itself, in any letter case of its id',
    async (from) => {
      for (const id of [ACTOR, ACTOR.toUpperCase()]) {
        const w = statusWorld(withStatus(from, ACTOR));
        // PostgreSQL matches a uuid in any letter case.
        const read = w.tx.profiles.findFirst.getMockImplementation()!;
        w.tx.profiles.findFirst.mockImplementation((args) =>
          read({
            ...args,
            where: { ...args.where, id: String(args.where.id).toLowerCase() },
          }),
        );
        const svc = service(w, EVERY_EDGE);
        await expect(
          svc.applyStatusTransition(request(), id, body('active')),
        ).rejects.toMatchObject(FORBIDDEN_EDGE);
        await expect(
          svc.transitionStatus(request(), id, body('active')),
        ).rejects.toMatchObject(FORBIDDEN_EDGE);
        expect(statusOf(w.data, ACTOR)).toBe(from);
      }
    },
  );

  it('lets somebody else reactivate that account', async () => {
    const w = statusWorld(withStatus('compromised'));
    await service(w, EVERY_EDGE).applyStatusTransition(
      request(),
      SUBJECT,
      body('active'),
    );
    expect(statusOf(w.data, SUBJECT)).toBe('active');
  });

  it('answers not found for an account of another tenant and writes nothing', async () => {
    const w = statusWorld();
    const before = structuredClone(w.data);
    const svc = service(w, EVERY_EDGE);
    await expect(
      svc.applyStatusTransition(request(), FOREIGN, body('closed')),
    ).rejects.toMatchObject(NOT_FOUND);
    await expect(
      svc.transitionStatus(request(), FOREIGN, body('closed')),
    ).rejects.toMatchObject(NOT_FOUND);
    untouched(w, before);
  });

  it('writes through a tenant-scoped compare-and-set', async () => {
    const w = statusWorld();
    await service(w, EVERY_EDGE).applyStatusTransition(
      request(),
      SUBJECT,
      body('suspended'),
    );
    expect(w.tx.profiles.updateMany).toHaveBeenCalledWith({
      where: { id: SUBJECT, tenant_id: T1, status: 'active' },
      data: { status: 'suspended', updated_at: expect.any(Date) },
    });
  });
});

describe('AC5 one intent id applies once', () => {
  it('answers the same on a replay and writes once', async () => {
    const w = statusWorld();
    const svc = service(w, EVERY_EDGE);
    const first = await svc.applyStatusTransition(
      request(),
      SUBJECT,
      body('suspended'),
    );
    const again = await svc.applyStatusTransition(
      request(),
      SUBJECT,
      body('suspended', body('suspended').intent_id.toUpperCase()),
    );
    expect(again).toEqual(first);
    expect(w.data.audit_logs).toHaveLength(1);
    expect(w.data.notifications).toHaveLength(1);
    expect(w.tx.profiles.updateMany).toHaveBeenCalledTimes(1);
    expect(w.tx.audit_facts.create).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['another target status', SUBJECT, body('closed'), {}],
    [
      'another reason',
      SUBJECT,
      body('suspended', undefined, 'other_reason'),
      {},
    ],
    ['another account', BYSTANDER, body('suspended'), {}],
    [
      'another actor',
      SUBJECT,
      body('suspended'),
      { user: { tenant_id: T1, sub: BYSTANDER } },
    ],
  ])('refuses %s under the same intent id', async (_n, id, next, caller) => {
    const w = statusWorld();
    w.data.user_roles.push(role(BYSTANDER, 'admin'));
    const svc = service(w, EVERY_EDGE);
    await svc.applyStatusTransition(request(), SUBJECT, body('suspended'));
    const before = structuredClone(w.data);
    await expect(
      svc.applyStatusTransition(request(caller), id, next),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(w.data).toEqual(before);
  });
});

describe('AC6 the audit record', () => {
  it('carries actor, subject, from, to and the reason code, ids only', async () => {
    const w = statusWorld();
    const answer = await service(w, EVERY_EDGE).applyStatusTransition(
      request(),
      SUBJECT,
      body('suspended'),
    );
    expect(w.data.audit_logs).toEqual([
      {
        tenant_id: T1,
        user_id: ACTOR,
        school_id: S1,
        action: 'identity.account.status_changed',
        resource_type: 'identity_account',
        resource_id: SUBJECT,
        status: 'success',
        intent_id: body('suspended').intent_id,
        catalogue_operation_id: 'identity.account.status_changed',
        changes: {
          from_status: 'active',
          to_status: 'suspended',
          reason_code: 'security_review',
          effective_at: answer.effective_at,
          request_digest: expect.stringMatching(/^[0-9a-f]{64}$/),
        },
      },
    ]);
    expect(w.tx.audit_facts.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: T1,
        organization_id: S1,
        fact_class: 'MUTATION',
        principal_id: ACTOR,
        intent_id: body('suspended').intent_id,
        target_ref: `identity_account:${SUBJECT}`,
      }),
    });
  });

  it.each(['audit_logs', 'audit_facts'] as const)(
    'rolls the change back when the %s write fails',
    async (target) => {
      const w = statusWorld();
      const before = structuredClone(w.data);
      w.tx[target].create.mockRejectedValue(new Error('AUDIT_DOWN'));
      await expect(
        service(w, EVERY_EDGE).applyStatusTransition(
          request(),
          SUBJECT,
          body('suspended'),
        ),
      ).rejects.toThrow();
      // The status write and the failing audit write were both reached.
      expect(w.tx.profiles.updateMany).toHaveBeenCalledTimes(1);
      expect(w.tx[target].create).toHaveBeenCalledTimes(1);
      expect(w.data).toEqual(before);
    },
  );

  it.each(['free text', 'Staff_Exit', 'a'.repeat(65), ''])(
    'refuses the reason %j before any read',
    async (reason) => {
      const w = statusWorld();
      await expect(
        service(w, EVERY_EDGE).applyStatusTransition(
          request(),
          SUBJECT,
          body('suspended', undefined, reason),
        ),
      ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });
      expect(w.prisma.$transaction).not.toHaveBeenCalled();
    },
  );
});

describe('AC7 the actor stays inside their own authority', () => {
  const schoolActor = (data: World) => {
    data.user_roles = data.user_roles.filter((r) => r.user_id !== ACTOR);
    data.user_roles.push(role(ACTOR, 'admin', S1));
    return data;
  };
  const apply = (data: World, target = SUBJECT) =>
    service(statusWorld(data), EVERY_EDGE).applyStatusTransition(
      request(),
      target,
      body('suspended'),
    );

  it('lets a school actor act on an account wholly inside their school', async () => {
    await expect(apply(schoolActor(baseWorld()))).resolves.toMatchObject({
      to_status: 'suspended',
    });
  });

  it('applies no role ceiling to a capability grant that carries no role', async () => {
    const data = baseWorld();
    data.access_grants.push({
      principal_id: SUBJECT,
      tenant_id: T1,
      organization_id: null,
      role: null,
    });
    await expect(apply(data)).resolves.toMatchObject({
      to_status: 'suspended',
    });
  });

  it.each([
    ['a role in another school', role(SUBJECT, 'teacher', S2)],
    ['a tenant-wide role', role(SUBJECT, 'teacher', null)],
  ])('answers not found to a school actor for %s', async (_n, extra) => {
    const data = schoolActor(baseWorld());
    data.user_roles.push(extra);
    await expect(apply(data)).rejects.toMatchObject(NOT_FOUND);
  });

  it('answers not found to a school actor for a canonical grant elsewhere', async () => {
    const data = schoolActor(baseWorld());
    data.access_grants.push({
      principal_id: SUBJECT,
      tenant_id: T1,
      organization_id: S2,
      role: null,
    });
    await expect(apply(data)).rejects.toMatchObject(NOT_FOUND);
  });

  it('answers not found to a school actor for an account with no grant', async () => {
    const data = schoolActor(baseWorld());
    data.user_roles = data.user_roles.filter((r) => r.user_id !== SUBJECT);
    await expect(apply(data)).rejects.toMatchObject(NOT_FOUND);
  });

  it('refuses an account holding a role above the actor ceiling', async () => {
    const data = baseWorld();
    data.user_roles = data.user_roles.filter((r) => r.user_id !== ACTOR);
    data.user_roles.push(role(ACTOR, 'principal'), role(SUBJECT, 'owner'));
    const before = structuredClone(data);
    await expect(apply(data)).rejects.toBeInstanceOf(ForbiddenException);
    expect(data).toEqual(before);
  });

  it('refuses an actor with no user administration row', async () => {
    const data = baseWorld();
    data.user_roles = data.user_roles.filter((r) => r.user_id !== ACTOR);
    await expect(apply(data)).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('AC8 the shipped binding proves no status to be this tenant alone', () => {
  const bound = () => {
    const providers = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      IdentityModule,
    ) as Array<{ provide?: unknown; useValue?: unknown }>;
    return providers.find(
      (p) => p.provide !== undefined && p.provide === ACCOUNT_STATUS_CUSTODY,
    );
  };

  it('binds a source that answers not proven without touching the database', async () => {
    expect(bound()?.useValue).toEqual(expect.any(Function));
    const w = statusWorld();
    const source = bound()?.useValue as AccountStatusCustody;
    await expect(source(asPrisma(w.tx), T1, SUBJECT)).resolves.toBe(false);
    expect(w.tx.$queryRaw).not.toHaveBeenCalled();
    expect(w.tx.user_roles.findMany).not.toHaveBeenCalled();
    expect(w.tx.access_grants.findMany).not.toHaveBeenCalled();
  });

  it.each<[string, (data: World) => void]>([
    ['nothing elsewhere', () => undefined],
    [
      'a role in another tenant',
      (d) => d.user_roles.push(role(SUBJECT, 'teacher', null, T2)),
    ],
    [
      'a platform role',
      (d) => d.user_roles.push(role(SUBJECT, 'platform_admin', null, null)),
    ],
    [
      'a canonical grant in another tenant',
      (d) => d.access_grants.push(grant(SUBJECT, null, null, T2)),
    ],
    [
      'a canonical platform grant',
      (d) => d.access_grants.push(grant(SUBJECT, null, null, null)),
    ],
  ])('refuses an account with %s and writes nothing', async (_n, add) => {
    const data = baseWorld();
    add(data);
    const w = statusWorld(data);
    const before = structuredClone(w.data);
    // The module's binding, then the service's own default.
    for (const svc of [
      service(
        w,
        EVERY_EDGE,
        REASONS,
        bound()?.useValue as AccountStatusCustody | undefined,
      ),
      new IdentityAccountService(
        asPrisma(w.prisma),
        undefined,
        EVERY_EDGE,
        REASONS,
      ),
    ]) {
      await expect(
        svc.applyStatusTransition(request(), SUBJECT, body('suspended')),
      ).rejects.toMatchObject(FORBIDDEN_EDGE);
    }
    untouched(w, before);
  });

  it('judges a school actor on the grants in this tenant only', async () => {
    const data = baseWorld();
    data.user_roles = data.user_roles.filter((r) => r.user_id !== ACTOR);
    data.user_roles.push(
      role(ACTOR, 'admin', S1),
      role(SUBJECT, 'teacher', null, T2),
    );
    await expect(
      service(statusWorld(data), EVERY_EDGE).applyStatusTransition(
        request(),
        SUBJECT,
        body('suspended'),
      ),
    ).resolves.toMatchObject({ to_status: 'suspended' });
  });
});

describe('AC9 the final tenant owner keeps access', () => {
  it.each(ENDS_ACCESS)('asks the owner guard before %s', async (to) => {
    const w = statusWorld();
    const before = structuredClone(w.data);
    owner.mockRejectedValue(new ConflictException('final owner'));
    await expect(
      service(w, EVERY_EDGE).applyStatusTransition(
        request(),
        SUBJECT,
        body(to),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(owner).toHaveBeenCalledWith(w.tx, T1, SUBJECT);
    untouched(w, before);
  });

  it('does not count an owner who cannot act as a remaining owner', async () => {
    const data = baseWorld();
    data.user_roles.push(
      role(ACTOR, 'platform_admin'),
      role(SUBJECT, 'owner'),
      role(BYSTANDER, 'owner'),
    );
    data.profiles = data.profiles.map((p) =>
      p.id === BYSTANDER ? { ...p, status: 'suspended' } : p,
    );
    const w = statusWorld(data);
    const before = structuredClone(w.data);
    await expect(
      service(w, EVERY_EDGE).applyStatusTransition(
        request(),
        SUBJECT,
        body('suspended'),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    untouched(w, before);
  });

  it('does not ask it when access is restored', async () => {
    const w = statusWorld(withStatus('suspended'));
    await service(w, EVERY_EDGE).applyStatusTransition(
      request(),
      SUBJECT,
      body('active'),
    );
    expect(owner).not.toHaveBeenCalled();
  });
});

describe('AC5 a retry identity is scoped to its tenant', () => {
  it('does not replay to an actor who lost their authority', async () => {
    const w = statusWorld();
    const apply = () =>
      service(w, EVERY_EDGE).applyStatusTransition(
        request(),
        SUBJECT,
        body('suspended'),
      );
    await apply();
    w.data.user_roles = w.data.user_roles.filter((r) => r.user_id !== ACTOR);
    await expect(apply()).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("does not answer from another tenant's record of the same intent id", async () => {
    const w = statusWorld();
    w.data.audit_logs.push({
      tenant_id: T2,
      action: 'identity.account.status_changed',
      resource_type: 'identity_account',
      resource_id: FOREIGN,
      intent_id: body('suspended').intent_id,
      changes: { request_digest: '0'.repeat(64) },
    });
    await expect(
      service(w, EVERY_EDGE).applyStatusTransition(
        request(),
        SUBJECT,
        body('suspended'),
      ),
    ).resolves.toMatchObject({ principal_id: SUBJECT, to_status: 'suspended' });
  });
});

describe('AC10 the notice record', () => {
  const apply = (w: ReturnType<typeof statusWorld>) =>
    service(w, EVERY_EDGE).applyStatusTransition(
      request(),
      SUBJECT,
      body('suspended'),
    );

  it('writes one in-app notice with no reason and no actor', async () => {
    const w = statusWorld();
    await apply(w);
    expect(w.data.notifications).toEqual([
      {
        tenant_id: T1,
        recipient_id: SUBJECT,
        subject: 'Account status changed',
        body: 'Your account status is now suspended.',
        type: 'account_status',
        channel: 'in_app',
        status: 'pending',
        metadata: { from_status: 'active', to_status: 'suspended' },
      },
    ]);
  });

  it('sends nothing to a public.users row that belongs to another tenant', async () => {
    const data = baseWorld();
    data.public_users = [{ id: SUBJECT, tenant_id: T2 }];
    const w = statusWorld(data);
    await apply(w);
    expect(w.data.notifications).toEqual([]);
  });

  it('still applies for an account with no public.users row', async () => {
    const data = baseWorld();
    data.public_users = data.public_users.filter((u) => u.id !== SUBJECT);
    const w = statusWorld(data);
    await apply(w);
    expect(w.data.notifications).toEqual([]);
    expect(statusOf(w.data, SUBJECT)).toBe('suspended');
  });
});

describe('AC11 the routed operation stays disabled for an allowed edge', () => {
  it('writes nothing', async () => {
    const w = statusWorld();
    const before = structuredClone(w.data);
    await expect(
      service(w, EVERY_EDGE).transitionStatus(
        request(),
        SUBJECT,
        body('suspended'),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    untouched(w, before);
    expect(w.prisma.$transaction).not.toHaveBeenCalled();
  });
});
