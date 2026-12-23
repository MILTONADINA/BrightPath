/**
 * Feature 30 FR-072 / AS-SC1 to AS-SC3: the one reader of a school capability.
 * The double applies the filters the reader sends (an unknown operator fails),
 * and each refusing case differs from an admitted one in a single fact.
 */
import { Logger } from '@nestjs/common';
import { asTx } from '../../common/testing/prisma-double.spec-helper';
import {
  holdsCapability,
  requireSchoolCapability,
} from './school-capability-holding.helper';

type Row = Record<string, unknown>;

const operators: Record<string, (value: unknown, bound: unknown) => boolean> = {
  in: (value, bound) => (bound as unknown[]).includes(value),
  has: (value, bound) => (value as unknown[]).includes(bound),
  isEmpty: (value, bound) => ((value as unknown[]).length === 0) === bound,
  lte: (value, bound) => (value as Date) <= (bound as Date),
  gt: (value, bound) => value !== null && (value as Date) > (bound as Date),
};

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return (condition as Row[]).every((part) => matches(row, part));
    if (key === 'OR')
      return (condition as Row[]).some((part) => matches(row, part));
    const value = row[key] ?? null;
    if (condition === null || typeof condition !== 'object')
      return value === condition;
    return Object.entries(condition).every(([operator, bound]) => {
      const holds = operators[operator];
      if (!holds) throw new Error(`unmodelled operator ${operator}`);
      return holds(value, bound);
    });
  });
}

const table = (rows: Row[]) => {
  const found = ({ where, take }: { where: Row; take?: number }) =>
    rows.filter((row) => matches(row, where)).slice(0, take);
  return {
    rows,
    findMany: jest.fn((query: { where: Row; take?: number }) =>
      Promise.resolve(found(query)),
    ),
    findFirst: jest.fn((query: { where: Row }) =>
      Promise.resolve(found(query)[0] ?? null),
    ),
  };
};

const TENANT = 'tenant-a';
const SCHOOL = 'school-1';
const PERSON = 'person-1';
const NOW = new Date('2026-12-23T12:00:00Z');
const at = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);

/** A capability no role holds, so only a grant naming it can give it. */
const NAMED = 'research.ethics.approve';
/** A capability of the teacher's closed list. */
const BY_ROLE = 'BP-ATTENDANCE-CAPTURE-001';

const grant = (overrides: Row = {}): Row => ({
  id: 'grant-1',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: PERSON,
  role: null,
  operations: [NAMED],
  purposes: [],
  mfa_condition: 'NONE',
  status: 'ACTIVE',
  effective_from: at(-60),
  effective_to: null,
  ...overrides,
});
const roleGrant = (overrides: Row = {}) =>
  grant({ role: 'teacher', operations: [], ...overrides });

interface World {
  grants?: Row[];
  revocations?: Row[];
  profile?: Row;
  school?: Row;
  membership?: Row;
}

function store(world: World = {}) {
  const tables = {
    access_grants: table(world.grants ?? [grant()]),
    access_grant_revocations: table(world.revocations ?? []),
    profiles: table([
      {
        id: PERSON,
        tenant_id: TENANT,
        status: 'active',
        archived_at: null,
        ...world.profile,
      },
    ]),
    organizations: table([
      {
        id: SCHOOL,
        tenant_id: TENANT,
        type: 'school',
        is_active: true,
        archived_at: null,
        ...world.school,
      },
    ]),
    user_roles: table([
      {
        id: 'membership-1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        user_id: PERSON,
        ...world.membership,
      },
    ]),
  };
  return { ...tables, tx: asTx(tables) };
}

const held = (
  world: World = {},
  capability = NAMED,
  secondFactorVerified = false,
) =>
  holdsCapability(
    TENANT,
    SCHOOL,
    capability,
    PERSON,
    NOW,
    store(world).tx,
    secondFactorVerified,
  );

const STEP_UP = { code: 'SECURITY.STEP_UP.REQUIRED' };

describe('FR-072 the one reader of a school capability', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterAll(() => jest.restoreAllMocks());

  it('AS-SC1 a live grant naming the capability is held', async () => {
    await expect(held()).resolves.toBe(true);
  });

  it('AS-SC1 a live role grant whose list holds it is held', async () => {
    await expect(held({ grants: [roleGrant()] }, BY_ROLE)).resolves.toBe(true);
  });

  it('AS-SC1 an administrator of the school with no named grant is refused', async () => {
    const administrator = roleGrant({
      role: 'school_administrator',
      operations: ['BP-GRANT-ISSUE-001'],
    });
    await expect(held({ grants: [administrator] })).resolves.toBe(false);
  });

  it('AS-SC2 tenant: a grant of another tenant is not held', async () => {
    const grants = [grant({ tenant_id: 'tenant-b' })];
    await expect(held({ grants })).resolves.toBe(false);
  });

  it('AS-SC2 school: a grant of a sibling school is not held', async () => {
    const grants = [grant({ organization_id: 'school-2' })];
    await expect(held({ grants })).resolves.toBe(false);
  });

  it('AS-SC2 capability: a grant naming another capability is not held', async () => {
    const grants = [grant({ operations: ['research.result.issue'] })];
    await expect(held({ grants })).resolves.toBe(false);
  });

  it('AS-SC2 capability: a role whose list lacks it is not held', async () => {
    const grants = [roleGrant()];
    await expect(held({ grants }, 'BP-GRADE-PUBLISH-001')).resolves.toBe(false);
  });

  it('AS-SC2 capability: the operation copy of a role row is not read', async () => {
    const grants = [roleGrant({ operations: [NAMED] })];
    await expect(held({ grants })).resolves.toBe(false);
  });

  it('AS-SC2 person: a grant of another person is not held', async () => {
    const grants = [grant({ principal_id: 'person-2' })];
    await expect(held({ grants })).resolves.toBe(false);
  });

  it('AS-SC2 window start: a grant not yet started is not held', async () => {
    const grants = [grant({ effective_from: at(1) })];
    await expect(held({ grants })).resolves.toBe(false);
  });

  it('AS-SC2 window end: a grant that has ended is not held', async () => {
    const grants = [grant({ effective_to: NOW })];
    await expect(held({ grants })).resolves.toBe(false);
  });

  it('AS-SC2 status: a grant that is not active is not held', async () => {
    const grants = [grant({ status: 'SUPERSEDED' })];
    await expect(held({ grants })).resolves.toBe(false);
  });

  it('AS-SC2 revocation: a revoked grant is not held', async () => {
    const revocations = [{ tenant_id: TENANT, grant_id: 'grant-1' }];
    await expect(held({ revocations })).resolves.toBe(false);
  });

  it.each([
    ['suspended', { status: 'suspended' }],
    ['archived', { archived_at: at(-1) }],
    ['of another tenant', { tenant_id: 'tenant-b' }],
  ])('AS-SC2 liveness: a holder %s holds nothing', async (_case, profile) => {
    await expect(held({ profile })).resolves.toBe(false);
  });

  it.each([
    ['only of a sibling school', { organization_id: 'school-2' }],
    ['of no school', { organization_id: null }],
    ['of another tenant', { tenant_id: 'tenant-b' }],
  ])(
    'AS-SC2 membership: a holder a member %s holds nothing',
    async (_case, membership) => {
      await expect(held({ membership })).resolves.toBe(false);
    },
  );

  it.each([
    ['a group', { type: 'group' }],
    ['deactivated', { is_active: false }],
    ['archived', { archived_at: at(-1) }],
    ['of another tenant', { tenant_id: 'tenant-b' }],
  ])('AS-SC2 leaf: a school that is %s answers no', async (_case, school) => {
    await expect(held({ school })).resolves.toBe(false);
  });

  it('AS-SC2 purpose: a grant limited to purposes is not held', async () => {
    const grants = [grant({ purposes: ['safeguarding'] })];
    await expect(held({ grants })).resolves.toBe(false);
  });

  it('AS-SC3 second factor: without it the reader demands step-up', async () => {
    const grants = [grant({ mfa_condition: 'REQUIRED' })];
    await expect(held({ grants })).rejects.toMatchObject(STEP_UP);
    await expect(held({ grants }, NAMED, true)).resolves.toBe(true);
  });

  it('AS-SC3 second factor: a row that needs none admits beside one that does', async () => {
    const grants = [
      grant({ id: 'grant-1', mfa_condition: 'REQUIRED' }),
      grant({ id: 'grant-2' }),
    ];
    await expect(held({ grants })).resolves.toBe(true);
  });

  it('AS-SC3 a revoked second-factor row demands nothing', async () => {
    const grants = [grant({ mfa_condition: 'REQUIRED' })];
    const revocations = [{ tenant_id: TENANT, grant_id: 'grant-1' }];
    await expect(held({ grants, revocations })).resolves.toBe(false);
  });

  it('AS-SC3 a revocation is seen by the next call', async () => {
    const world = store();
    const ask = () =>
      holdsCapability(TENANT, SCHOOL, NAMED, PERSON, NOW, world.tx);
    await expect(ask()).resolves.toBe(true);
    world.access_grant_revocations.rows.push({
      tenant_id: TENANT,
      grant_id: 'grant-1',
    });
    await expect(ask()).resolves.toBe(false);
  });

  it('a live grant beside 450 revoked ones is still found', async () => {
    const ids = Array.from(
      { length: 450 },
      (_unused, index) => `grant-${String(index).padStart(4, '0')}`,
    );
    const grants = [
      ...ids.map((id) => grant({ id })),
      grant({ id: 'grant-9999' }),
    ];
    const revocations = ids.map((grant_id) => ({
      tenant_id: TENANT,
      grant_id,
    }));
    await expect(held({ grants, revocations })).resolves.toBe(true);
  });

  it.each([
    ['tenant', ['', SCHOOL, NAMED, PERSON]],
    ['school', [TENANT, '', NAMED, PERSON]],
    ['capability', [TENANT, SCHOOL, '', PERSON]],
    ['person', [TENANT, SCHOOL, NAMED, '']],
  ] as const)('an empty %s holds nothing', async (_case, [t, s, c, p]) => {
    await expect(holdsCapability(t, s, c, p, NOW, store().tx)).resolves.toBe(
      false,
    );
  });
});

describe('FR-072 the route form of the reader', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterAll(() => jest.restoreAllMocks());

  const request = (user: object) => ({
    user: { sub: PERSON, tenant_id: TENANT, ...user },
  });
  const current = () => store({ grants: [grant({ effective_from: at(-1e6) })] });

  it('AS-SC3 reads for the real actor of the request and admits them', async () => {
    const world = current();
    await expect(
      requireSchoolCapability(request({}), SCHOOL, NAMED, world.tx),
    ).resolves.toBeUndefined();
    expect(world.access_grants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          principal_id: PERSON,
          tenant_id: TENANT,
        }) as object,
      }),
    );
  });

  it.each([
    ['an acting user', { actorSub: 'person-9' }],
    ['an impersonation session', { impersonationSessionId: 'session-9' }],
  ])(
    'AS-SC3 an impersonated request with %s reads nothing',
    async (_case, user) => {
      const world = current();
      await expect(
        requireSchoolCapability(request(user), SCHOOL, NAMED, world.tx),
      ).rejects.toMatchObject({ status: 403 });
      expect(world.access_grants.findMany).not.toHaveBeenCalled();
      expect(world.profiles.findFirst).not.toHaveBeenCalled();
    },
  );

  it('AS-SC3 a person who does not hold it is refused', async () => {
    const world = current();
    await expect(
      requireSchoolCapability(
        request({ sub: 'person-2' }),
        SCHOOL,
        NAMED,
        world.tx,
      ),
    ).rejects.toMatchObject({
      response: { code: 'OPERATION.NOT_PERMITTED' },
    });
  });

  it('AS-SC3 a second-factor row is admitted only with the factor', async () => {
    const world = store({
      grants: [grant({ mfa_condition: 'REQUIRED', effective_from: at(-1e6) })],
    });
    await expect(
      requireSchoolCapability(request({}), SCHOOL, NAMED, world.tx),
    ).rejects.toMatchObject(STEP_UP);
    await expect(
      requireSchoolCapability(request({}), SCHOOL, NAMED, world.tx, true),
    ).resolves.toBeUndefined();
  });
});
