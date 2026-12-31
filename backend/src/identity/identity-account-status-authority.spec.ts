import { MODULE_METADATA } from '@nestjs/common/constants';
import { rolesGrantIdentityCapability } from '../common/capabilities/identity.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACCOUNT_STATUS_REASONS_PROVIDER,
  type AccountStatusEdges,
} from './identity-account-status-edges.token';
import {
  ACCOUNT_STATUS_REASON_CODES,
  ACCOUNT_STATUSES,
} from './identity-account-status.rules';
import { IdentityModule } from './identity.module';
import {
  ACTOR,
  BYSTANDER,
  S1,
  S2,
  SUBJECT,
  T1,
  T2,
  baseWorld,
  body,
  grant,
  makeActorOperator,
  request,
  role,
  service,
  statusOf,
  statusWorld,
  type World,
} from './identity-account-status.spec-helper';

// Feature 21 FR-016 / US-21.5, repair round 1: who may change whose status,
// and what one request may carry (docs/evidence/account-status-effects-spec.md
// AC12 to AC18). The release gate and capability gate are opened as in the
// transition spec; the whole-chain proofs run in the PGlite contract.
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

const holds = jest.mocked(rolesGrantIdentityCapability);

const EVERY_EDGE: AccountStatusEdges = ACCOUNT_STATUSES.flatMap((from) =>
  ACCOUNT_STATUSES.filter((to) => to !== from).map((to) => [from, to] as const),
);
const NOT_FOUND = { code: ErrorCode.RESOURCE_NOT_FOUND };
const FORBIDDEN_EDGE = { code: ErrorCode.IDENTITY_STATUS_EDGE_FORBIDDEN };
const CEILING = { code: ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED };
const hyphenless = (id: string) => id.replace(/-/g, '');

const suspend = (
  w: ReturnType<typeof statusWorld>,
  target = SUBJECT,
  over = {},
) =>
  service(w, EVERY_EDGE).applyStatusTransition(
    request(over),
    target,
    body('suspended'),
  );

beforeEach(() => {
  jest.resetAllMocks();
  holds.mockReturnValue(true);
});

describe('AC12 one spelling of every id, the stored one', () => {
  it.each([
    ['hyphenless', hyphenless(SUBJECT)],
    ['braced', `{${SUBJECT.toUpperCase()}}`],
  ])('locks, answers and records the stored id for a %s id', async (_n, id) => {
    const w = statusWorld();
    const answer = await suspend(w, id);
    expect(answer.principal_id).toBe(SUBJECT);
    expect(w.data.audit_logs[0].resource_id).toBe(SUBJECT);
    const locks = JSON.stringify(w.tx.$executeRaw.mock.calls);
    expect(locks).toContain(`${T1}:${SUBJECT}`);
    expect(locks).not.toContain(id);
  });

  it('replays for the actor id written in upper case', async () => {
    const w = statusWorld();
    const first = await suspend(w);
    await expect(
      suspend(w, SUBJECT, {
        user: { tenant_id: T1, sub: ACTOR.toUpperCase() },
      }),
    ).resolves.toEqual(first);
    expect(w.data.audit_logs).toHaveLength(1);
  });
});

describe('AC13 nobody changes their own status', () => {
  it.each([ACTOR, hyphenless(ACTOR), `{${ACTOR}}`, ACTOR.toUpperCase()])(
    'refuses %s on every edge, applied or routed',
    async (spelling) => {
      for (const [from, to] of EVERY_EDGE) {
        const data = baseWorld();
        for (const p of data.profiles) if (p.id === ACTOR) p.status = from;
        const w = statusWorld(data);
        const svc = service(w, EVERY_EDGE);
        const own = { user: { tenant_id: T1, sub: spelling } };
        await expect(
          svc.applyStatusTransition(request(own), ACTOR, body(to)),
        ).rejects.toMatchObject(FORBIDDEN_EDGE);
        await expect(
          svc.transitionStatus(request(own), ACTOR, body(to)),
        ).rejects.toMatchObject(FORBIDDEN_EDGE);
        expect(statusOf(w.data, ACTOR)).toBe(from);
      }
    },
  );
});

describe('AC14 canonical grants are judged by their own grantors', () => {
  const world = (subjectRole: string, extra: (d: World) => void = () => {}) => {
    const data = baseWorld();
    data.access_grants.push(grant(SUBJECT, subjectRole));
    extra(data);
    return statusWorld(data);
  };
  const headmaster = (d: World) =>
    d.access_grants.push(grant(ACTOR, 'school_administrator'));
  const operator = makeActorOperator;

  it.each(['teacher', 'finance_preparer', 'finance_approver'])(
    'a school administrator suspends a %s grant holder',
    async (name) => {
      const w = world(name, headmaster);
      await expect(suspend(w)).resolves.toMatchObject({
        to_status: 'suspended',
      });
    },
  );

  it.each([
    'teacher',
    'finance_preparer',
    'finance_approver',
    'school_administrator',
  ])(
    'refuses a %s grant holder without that grantor, naming no role',
    async (name) => {
      const w = world(name);
      const before = structuredClone(w.data);
      const error: unknown = await suspend(w).catch((e: unknown) => e);
      expect(error).toMatchObject(CEILING);
      expect(JSON.stringify(error)).not.toContain(name);
      expect(w.data).toEqual(before);
    },
  );

  it.each([
    ['canonical', () => world('platform_release_owner', headmaster)],
    [
      'legacy',
      () => {
        const data = baseWorld();
        data.user_roles.push(role(SUBJECT, 'mystery_role', S1));
        return statusWorld(data);
      },
    ],
  ])('refuses an unknown %s role with the same code', async (_n, build) => {
    const error: unknown = await suspend(build()).catch((e: unknown) => e);
    expect(error).toMatchObject(CEILING);
    expect(JSON.stringify(error)).not.toMatch(/mystery|release_owner/);
  });

  it('lets a platform operator suspend a second school administrator', async () => {
    const w = world('school_administrator', (d) => {
      operator(d);
      d.access_grants.push(grant(BYSTANDER, 'school_administrator'));
    });
    await expect(suspend(w)).resolves.toMatchObject({ to_status: 'suspended' });
  });

  it.each([
    ['there is no other administrator', () => {}],
    [
      'the other one cannot act',
      (d: World) => {
        d.access_grants.push(grant(BYSTANDER, 'school_administrator'));
        for (const p of d.profiles)
          if (p.id === BYSTANDER) p.status = 'suspended';
      },
    ],
  ])('keeps the last school administrator when %s', async (_n, others) => {
    const w = world('school_administrator', (d) => {
      operator(d);
      others(d);
    });
    const before = structuredClone(w.data);
    await expect(suspend(w)).rejects.toMatchObject({
      code: ErrorCode.ACCESS_GRANT_LAST_ADMINISTRATOR,
    });
    expect(w.data).toEqual(before);
  });

  it('does not count a scheduled grant as the last administrator', async () => {
    const w = world('school_administrator', (d) => {
      operator(d);
      for (const g of d.access_grants)
        if (g.principal_id === SUBJECT)
          g.effective_from = new Date('2999-01-01');
    });
    await expect(suspend(w)).resolves.toMatchObject({ to_status: 'suspended' });
  });

  it('locks the identity row that grant writes lock, before reading grants', async () => {
    const w = statusWorld();
    await suspend(w);
    const [first] = w.tx.$queryRaw.mock.calls;
    for (const part of ['FROM auth.users', 'FOR UPDATE', SUBJECT]) {
      expect(JSON.stringify(first)).toContain(part);
    }
    // After the school locks: a grant issuer takes them in that order.
    const lastSchoolLock = w.tx.$executeRaw.mock.calls.findIndex((call) =>
      JSON.stringify(call).includes(`access-role-grants:${T1}:${S2}`),
    );
    expect(lastSchoolLock).toBeGreaterThanOrEqual(0);
    expect(w.tx.$queryRaw.mock.invocationCallOrder[0]).toBeGreaterThan(
      w.tx.$executeRaw.mock.invocationCallOrder[lastSchoolLock],
    );
  });

  it('locks every school when there is more than one page of them', async () => {
    const data = baseWorld();
    const extra = Array.from(
      { length: 205 },
      (_, n) => `f0000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    );
    data.organizations.push(
      ...extra.map((id) => ({ id, tenant_id: T1, type: 'school' })),
    );
    const w = statusWorld(data);
    await suspend(w);
    const locks = JSON.stringify(w.tx.$executeRaw.mock.calls);
    for (const school of [S1, S2, ...extra]) {
      expect(locks).toContain(`access-role-grants:${T1}:${school}`);
    }
  });

  it('takes the grant lock of every school before reading grants', async () => {
    const w = statusWorld();
    await suspend(w);
    const locks = w.tx.$executeRaw.mock.calls.map((call) =>
      JSON.stringify(call),
    );
    for (const school of [S1, S2]) {
      const index = locks.findIndex((l) =>
        l.includes(`access-role-grants:${T1}:${school}`),
      );
      expect(index).toBeGreaterThanOrEqual(0);
      expect(w.tx.$executeRaw.mock.invocationCallOrder[index]).toBeLessThan(
        w.tx.$queryRaw.mock.invocationCallOrder[0],
      );
    }
  });
});

describe('AC19 a platform operator contains, and nothing else', () => {
  const second = (actor: (d: World) => void) => {
    const data = baseWorld();
    data.access_grants.push(
      grant(SUBJECT, 'school_administrator'),
      grant(BYSTANDER, 'school_administrator'),
    );
    actor(data);
    return statusWorld(data);
  };
  const refused = async (
    w: ReturnType<typeof statusWorld>,
    over = {},
    to: 'suspended' | 'active' = 'suspended',
  ) => {
    const before = structuredClone(w.data);
    await expect(
      service(w, EVERY_EDGE).applyStatusTransition(
        request(over),
        SUBJECT,
        body(to),
      ),
    ).rejects.toMatchObject({ status: 403 });
    expect(w.data).toEqual(before);
  };

  it.each(['compromised', 'closed'] as const)(
    'contains a second school administrator as %s',
    async (to) => {
      const w = second(makeActorOperator);
      await service(w, EVERY_EDGE).applyStatusTransition(
        request(),
        SUBJECT,
        body(to),
      );
      expect(statusOf(w.data, SUBJECT)).toBe(to);
    },
  );

  it.each<[string, (d: World) => void]>([
    [
      'an operator grant on an account of a tenant',
      (d) => {
        d.user_roles = d.user_roles.filter((r) => r.user_id !== ACTOR);
        d.access_grants.push(grant(ACTOR, 'platform_operator', null, null));
      },
    ],
    [
      'a revoked operator grant',
      (d) => {
        makeActorOperator(d);
        d.platform_grant_revocations.push({
          grant_id: d.access_grants[d.access_grants.length - 1].id,
        });
      },
    ],
    [
      'an expired operator grant',
      (d) => {
        makeActorOperator(d);
        d.access_grants[d.access_grants.length - 1].effective_to = new Date(0);
      },
    ],
    [
      'a tenant-filed platform_admin label',
      (d) => {
        d.user_roles = d.user_roles.filter((r) => r.user_id !== ACTOR);
        d.user_roles.push(role(ACTOR, 'platform_admin'));
      },
    ],
  ])('refuses %s', async (_n, actor) => {
    await refused(second(actor));
  });

  it('refuses an operator who is impersonating', async () => {
    await refused(second(makeActorOperator), {
      user: { tenant_id: T1, sub: ACTOR, actorSub: BYSTANDER },
    });
  });

  it('gives no way to restore access', async () => {
    const w = second(makeActorOperator);
    for (const p of w.data.profiles)
      if (p.id === SUBJECT) p.status = 'suspended';
    await refused(w, {}, 'active');
  });

  it('gives nothing over an account that is no administrator', async () => {
    const data = baseWorld();
    makeActorOperator(data);
    await refused(statusWorld(data));
  });

  it('does not find another operator', async () => {
    const w = second((d) => {
      makeActorOperator(d);
      for (const p of d.profiles) if (p.id === SUBJECT) p.tenant_id = null;
    });
    await expect(suspend(w)).rejects.toMatchObject(NOT_FOUND);
  });
});

describe('AC15 authority comes from the rows that hold the capability', () => {
  const grantOnly = () => {
    const data = baseWorld();
    data.user_roles = data.user_roles.filter((r) => r.user_id !== ACTOR);
    data.access_grants.push(grant(ACTOR, 'school_administrator'));
    return data;
  };

  it('lets a grant-only school administrator act in their school', async () => {
    await expect(suspend(statusWorld(grantOnly()))).resolves.toMatchObject({
      to_status: 'suspended',
    });
  });

  it('keeps a grant-only school administrator inside their school', async () => {
    const data = grantOnly();
    data.user_roles.push(role(SUBJECT, 'teacher', S2));
    await expect(suspend(statusWorld(data))).rejects.toMatchObject(NOT_FOUND);
  });

  it('takes no school from an administration row without the capability', async () => {
    holds.mockImplementation((roles) => roles.includes('admin'));
    const data = baseWorld();
    data.user_roles = data.user_roles.filter(
      (r) => r.user_id !== ACTOR && r.user_id !== SUBJECT,
    );
    data.user_roles.push(
      role(ACTOR, 'admin', S1),
      role(ACTOR, 'principal', S2),
      role(SUBJECT, 'teacher', S2),
    );
    const w = statusWorld(data);
    const before = structuredClone(w.data);
    await expect(suspend(w)).rejects.toMatchObject(NOT_FOUND);
    expect(w.data).toEqual(before);
  });

  it('refuses an actor none of whose rows holds the capability', async () => {
    holds.mockReturnValue(false);
    const w = statusWorld();
    const before = structuredClone(w.data);
    await expect(suspend(w)).rejects.toMatchObject({ status: 403 });
    expect(w.data).toEqual(before);
  });
});

describe('AC16 the routed refusal answers not found outside the school scope', () => {
  const schoolActor = (subjectSchool: string) => {
    const data = baseWorld();
    data.user_roles = data.user_roles.filter(
      (r) => r.user_id !== ACTOR && r.user_id !== SUBJECT,
    );
    data.user_roles.push(
      role(ACTOR, 'admin', S1),
      role(SUBJECT, 'teacher', subjectSchool),
    );
    return statusWorld(data);
  };
  const routed = (w: ReturnType<typeof statusWorld>) =>
    service(w).transitionStatus(request(), SUBJECT, body('suspended'));

  it('answers not found for an account of another school', async () => {
    await expect(routed(schoolActor(S2))).rejects.toMatchObject(NOT_FOUND);
  });

  it('answers the edge refusal for an account of the actor school', async () => {
    await expect(routed(schoolActor(S1))).rejects.toMatchObject(FORBIDDEN_EDGE);
  });
});

describe('AC17 a stored retry record that cannot be read is refused', () => {
  it.each([
    ['an unknown from state', { from_status: 'bogus' }],
    ['an unknown to state', { to_status: 'bogus' }],
    ['no effective time', { effective_at: 1 }],
  ])('refuses %s', async (_n, broken) => {
    const w = statusWorld();
    await suspend(w);
    const stored = w.data.audit_logs[0];
    stored.changes = Object.assign({}, stored.changes, broken);
    await expect(suspend(w)).rejects.toMatchObject({ status: 500 });
  });

  it.each([
    ['no changes', { changes: null }],
    ['a list of changes', { changes: [] }],
    ['no account id', { resource_id: null }],
  ])('refuses a record with %s', async (_n, broken) => {
    const w = statusWorld();
    await suspend(w);
    Object.assign(w.data.audit_logs[0], broken);
    await expect(suspend(w)).rejects.toMatchObject({ status: 500 });
  });
});

describe('AC18 the reason code comes from a closed list', () => {
  it('refuses a code outside the list and writes nothing', async () => {
    const w = statusWorld();
    const before = structuredClone(w.data);
    await expect(
      service(w, EVERY_EDGE).applyStatusTransition(
        request(),
        SUBJECT,
        body('suspended', undefined, 'jane_doe_left'),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });
    expect(w.data).toEqual(before);
  });
});

describe('AC18 the production binding lists no reason', () => {
  it('binds the reviewed constant, empty and frozen, and applies nothing', async () => {
    expect(
      Reflect.getMetadata(MODULE_METADATA.PROVIDERS, IdentityModule),
    ).toContain(ACCOUNT_STATUS_REASONS_PROVIDER);
    expect(ACCOUNT_STATUS_REASONS_PROVIDER.useValue).toBe(
      ACCOUNT_STATUS_REASON_CODES,
    );
    expect(ACCOUNT_STATUS_REASON_CODES).toHaveLength(0);
    expect(Object.isFrozen(ACCOUNT_STATUS_REASON_CODES)).toBe(true);
    await expect(
      service(
        statusWorld(),
        EVERY_EDGE,
        ACCOUNT_STATUS_REASON_CODES,
      ).applyStatusTransition(request(), SUBJECT, body('suspended')),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });
  });
});

describe('AC8 what another tenant holds selects nothing', () => {
  /** Everything the actor is answered and everything written here. */
  const observed = async (data: World) => {
    const w = statusWorld(data);
    const answer = await suspend(w).then(
      (applied) => ({ ...applied, effective_at: 'normalised' }),
      (error: { getStatus(): number; getResponse(): unknown }) => ({
        status: error.getStatus(),
        response: error.getResponse(),
      }),
    );
    return {
      answer,
      stored: statusOf(w.data, SUBJECT),
      audits: w.data.audit_logs.length,
      notices: w.data.notifications.length,
    };
  };

  it.each<[string, (data: World) => void]>([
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
      (d) => d.access_grants.push(grant(SUBJECT, 'teacher', S2, T2)),
    ],
    [
      'a canonical platform grant',
      (d) =>
        d.access_grants.push(grant(SUBJECT, 'platform_operator', null, null)),
    ],
  ])('answers and writes the same with %s', async (_n, add) => {
    const data = baseWorld();
    add(data);
    expect(await observed(data)).toEqual(await observed(baseWorld()));
  });
});
