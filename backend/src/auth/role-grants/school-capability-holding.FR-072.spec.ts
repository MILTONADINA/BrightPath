/**
 * Feature 30 FR-072 / AS-SC1 to AS-SC3: the one reader of a school capability.
 * The double applies the filters the reader sends (an unknown operator fails),
 * and each refusing case differs from an admitted one in a single fact. The
 * catalogue is replaced: the shipped one is empty.
 */
import { Logger } from '@nestjs/common';
import { asTx } from '../../common/testing/prisma-double.spec-helper';
import {
  capabilitiesHeldAt,
  holdsCapability,
  isStaffMemberOfSchool,
  requireSchoolCapability,
  schoolsWhereCapabilityHeld,
} from './school-capability-holding.helper';

/** A capability no role holds, so only a grant naming it can give it. */
const NAMED = 'research.ethics.approve';
/** A capability of the teacher's closed list. */
const BY_ROLE = 'BP-ATTENDANCE-CAPTURE-001';
const SECOND_FACTOR = 'tertiary.award.record';
const UNLISTED = 'school.named_approver.university.research_ethics';

jest.mock('./school-capability.catalogue', () => {
  const listed = {
    'research.ethics.approve': { spec: 'test', mfa: 'NONE' },
    'research.result.issue': { spec: 'test', mfa: 'NONE' },
    'BP-ATTENDANCE-CAPTURE-001': { spec: 'test', mfa: 'NONE' },
    'BP-GRADE-PUBLISH-001': { spec: 'test', mfa: 'NONE' },
    'tertiary.award.record': { spec: 'test', mfa: 'REQUIRED' },
  };
  return {
    SCHOOL_CAPABILITIES: listed,
    isSchoolCapability: (id: string) =>
      Object.prototype.hasOwnProperty.call(listed, id),
  };
});

type Row = Record<string, unknown>;

const operators: Record<string, (value: unknown, bound: unknown) => boolean> = {
  in: (value, bound) => (bound as unknown[]).includes(value),
  has: (value, bound) => (value as unknown[]).includes(bound),
  isEmpty: (value, bound) => ((value as unknown[]).length === 0) === bound,
  lte: (value, bound) => (value as Date) <= (bound as Date),
  gt: (value, bound) => value !== null && (value as Date) > (bound as Date),
  is: (value, bound) => value !== null && matches(value as Row, bound as Row),
};

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return (condition as Row[]).every((part) => matches(row, part));
    if (key === 'OR')
      return (condition as Row[]).some((part) => matches(row, part));
    if (key === 'NOT') return !matches(row, condition as Row);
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

type TableQuery = { where: Row; take?: number; distinct?: string[] };

const table = (rows: Row[]) => {
  const found = ({ where, take, distinct }: TableQuery) => {
    const matched = rows.filter((row) => matches(row, where));
    const seen = new Set<string>();
    // As the database does: distinct first, then the bound.
    const unique = distinct
      ? matched.filter((row) => {
          const key = distinct.map((column) => String(row[column])).join();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
      : matched;
    return unique.slice(0, take);
  };
  return {
    rows,
    findMany: jest.fn((query: TableQuery) => Promise.resolve(found(query))),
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

const grant = (overrides: Row = {}): Row => ({
  id: 'grant-1',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: PERSON,
  role: null,
  operations: [NAMED],
  purposes: [],
  delegable: false,
  mfa_condition: 'NONE',
  status: 'ACTIVE',
  effective_from: at(-60),
  effective_to: null,
  ...overrides,
});
const roleGrant = (overrides: Row = {}) =>
  grant({ role: 'teacher', operations: [], ...overrides });
/** The staff role grant that makes the person a member of the school. */
const staffGrant = (overrides: Row = {}) =>
  roleGrant({ id: 'member-1', role: 'finance_preparer', ...overrides });

const group = (overrides: Row = {}) => ({
  tenant_id: TENANT,
  type: 'group',
  parent_organization_id: null,
  is_active: true,
  ...overrides,
});

interface World {
  /** Grant rows beside the membership grant. */
  grants?: Row[];
  staff?: Row[];
  revocations?: Row[];
  profile?: Row;
  school?: Row;
}

function store(world: World = {}) {
  const tables = {
    access_grants: table([
      ...(world.staff ?? [staffGrant()]),
      ...(world.grants ?? [grant()]),
    ]),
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
        schools: { tenant_id: TENANT, is_active: true },
        parent_organization_id: null,
        organizations: null,
        ...world.school,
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

const member = (world: World) =>
  isStaffMemberOfSchool(TENANT, SCHOOL, PERSON, NOW, store(world).tx);

const STEP_UP = { code: 'SECURITY.STEP_UP.REQUIRED' };

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

describe('FR-072 the one reader of a school capability', () => {
  it('AS-SC1 a live grant naming the capability is held', async () => {
    await expect(held()).resolves.toBe(true);
  });

  it('AS-SC1 a live role grant whose list holds it is held', async () => {
    await expect(held({ grants: [roleGrant()] }, BY_ROLE)).resolves.toBe(true);
  });

  it('AS-SC1 an administrator of the school with no named grant is refused', async () => {
    const staff = [
      staffGrant({
        role: 'school_administrator',
        operations: ['BP-GRANT-ISSUE-001'],
      }),
    ];
    await expect(held({ staff, grants: [] })).resolves.toBe(false);
  });

  it('AS-SC2 catalogue: an unlisted id is not answered, however granted', async () => {
    const grants = [grant({ operations: [UNLISTED] })];
    await expect(held({ grants }, UNLISTED)).resolves.toBe(false);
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

  it('AS-SC2 delegable: a row a delegable holder issued is not held', async () => {
    const grants = [grant({ delegable: true })];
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
    ['a group', { type: 'group' }],
    ['not of type school', { type: 'department' }],
    ['deactivated', { is_active: false }],
    ['archived', { archived_at: at(-1) }],
    ['of another tenant', { tenant_id: 'tenant-b' }],
    ['without a school record', { schools: null }],
    [
      'with an inactive school record',
      { schools: { tenant_id: TENANT, is_active: false } },
    ],
    [
      'under an inactive group',
      {
        parent_organization_id: 'group-1',
        organizations: group({ is_active: false }),
      },
    ],
    [
      'under a parent that is not a group',
      {
        parent_organization_id: 'school-9',
        organizations: group({ type: 'school' }),
      },
    ],
  ])('AS-SC2 school test: a school %s answers no', async (_case, school) => {
    await expect(held({ school })).resolves.toBe(false);
  });

  it('AS-SC1 a school under an active root group answers', async () => {
    const school = {
      parent_organization_id: 'group-1',
      organizations: group(),
    };
    await expect(held({ school })).resolves.toBe(true);
  });

  it('AS-SC2 purpose: a grant limited to purposes is not held', async () => {
    const grants = [grant({ purposes: ['safeguarding'] })];
    await expect(held({ grants })).resolves.toBe(false);
  });

  it('AS-SC3 second factor: a row that requires it demands step-up', async () => {
    const grants = [grant({ mfa_condition: 'REQUIRED' })];
    await expect(held({ grants })).rejects.toMatchObject(STEP_UP);
    await expect(held({ grants }, NAMED, true)).resolves.toBe(true);
  });

  it('AS-SC3 second factor: the catalogue requires it whatever the row says', async () => {
    const grants = [grant({ operations: [SECOND_FACTOR] })];
    await expect(held({ grants }, SECOND_FACTOR)).rejects.toMatchObject(
      STEP_UP,
    );
    await expect(held({ grants }, SECOND_FACTOR, true)).resolves.toBe(true);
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

describe('FR-072 staff membership of a school', () => {
  it('a live staff role grant and no label row is membership', async () => {
    await expect(member({})).resolves.toBe(true);
  });

  it.each([
    'school_administrator',
    'teacher',
    'finance_preparer',
    'finance_approver',
  ])('the %s role grant is membership', async (role) => {
    await expect(member({ staff: [staffGrant({ role })] })).resolves.toBe(true);
  });

  it.each([
    ['no grant at all, whatever label rows exist', []],
    ['only a guardian role', [staffGrant({ role: 'parent' })]],
    ['only a learner role', [staffGrant({ role: 'student' })]],
    ['only a named grant', [grant()]],
    [
      'a staff role at a sibling school',
      [staffGrant({ organization_id: 'school-2' })],
    ],
    [
      'a staff role in another tenant',
      [staffGrant({ tenant_id: 'tenant-b' })],
    ],
    ['an ended staff role', [staffGrant({ effective_to: NOW })]],
    ['a staff role not yet started', [staffGrant({ effective_from: at(1) })]],
    ['a superseded staff role', [staffGrant({ status: 'SUPERSEDED' })]],
  ])('%s is not membership', async (_case, staff) => {
    const world = { staff, grants: [] };
    await expect(member(world)).resolves.toBe(false);
  });

  it('a revoked staff role ends membership and the named grant stops', async () => {
    const revocations = [{ tenant_id: TENANT, grant_id: 'member-1' }];
    await expect(member({ revocations })).resolves.toBe(false);
    await expect(held({ revocations })).resolves.toBe(false);
  });

  it('an ended staff role ends membership and the named grant stops', async () => {
    const staff = [staffGrant({ effective_to: at(-1) })];
    await expect(held({ staff })).resolves.toBe(false);
  });
});

describe('FR-072 the shipped catalogue', () => {
  const shipped = jest.requireActual<
    typeof import('./school-capability.catalogue')
  >('./school-capability.catalogue');

  it.each([
    UNLISTED,
    'constructor',
    '__proto__',
    'toString',
    'hasOwnProperty',
  ])('does not list %s', (id) => {
    expect(shipped.isSchoolCapability(id)).toBe(false);
  });
});

describe('FR-072 the list forms of the reader', () => {
  const other = (overrides: Row = {}) => ({
    organization_id: 'school-2',
    ...overrides,
  });
  /** Two schools of the tenant, the person staff and named at both. */
  const two = (extra: World = {}) => {
    const world = store({
      staff: [staffGrant(), staffGrant(other({ id: 'member-2' }))],
      grants: [grant(), grant(other({ id: 'grant-2' }))],
      ...extra,
    });
    world.organizations.rows.push({
      ...world.organizations.rows[0],
      id: 'school-2',
    });
    return world;
  };
  const schools = (world: ReturnType<typeof store>, capability = NAMED) =>
    schoolsWhereCapabilityHeld(TENANT, capability, PERSON, NOW, world.tx);

  it('AS-SC5 answers each school where the capability is held', async () => {
    await expect(schools(two())).resolves.toEqual([SCHOOL, 'school-2']);
  });

  it.each([
    ['a sibling school without the named grant', { grants: [grant()] }],
    [
      "another tenant's school",
      {
        grants: [grant(), grant(other({ id: 'grant-2', tenant_id: 'x' }))],
      },
    ],
    [
      'a school whose grant ended',
      { grants: [grant(), grant(other({ id: 'g2', effective_to: NOW }))] },
    ],
    [
      'a school where the staff role grant ended',
      {
        staff: [
          staffGrant(),
          staffGrant(other({ id: 'member-2', effective_to: NOW })),
        ],
      },
    ],
  ] as [string, World][])('AS-SC5 does not answer %s', async (_case, extra) => {
    await expect(schools(two(extra))).resolves.toEqual([SCHOOL]);
  });

  it('AS-SC5 an unlisted id reads nothing', async () => {
    const world = two();
    await expect(schools(world, UNLISTED)).resolves.toEqual([]);
    expect(world.access_grants.findMany).not.toHaveBeenCalled();
  });

  it('AS-SC5 over the bound it answers none and says so', async () => {
    const warned = jest.spyOn(Logger.prototype, 'warn');
    warned.mockClear();
    const grants = Array.from({ length: 201 }, (_unused, index) =>
      grant({ id: `g-${index}`, organization_id: `school-${index}` }),
    );
    await expect(schools(two({ grants }))).resolves.toEqual([]);
    expect(warned).toHaveBeenCalledWith(
      `school_capability_list_over_bound_total{capability=${NAMED}}`,
    );
  });

  it('AS-SC5 demands step-up only when no school holds without it, naming none', async () => {
    const needs = { grants: [grant({ mfa_condition: 'REQUIRED' })] };
    const error = await schools(store(needs)).catch((caught: unknown) => caught);
    expect(error).toMatchObject(STEP_UP);
    expect(JSON.stringify(error)).not.toContain(SCHOOL);
    await expect(
      schoolsWhereCapabilityHeld(
        TENANT,
        NAMED,
        PERSON,
        NOW,
        store(needs).tx,
        true,
      ),
    ).resolves.toEqual([SCHOOL]);
    const mixed = two({
      grants: [
        grant({ mfa_condition: 'REQUIRED' }),
        grant(other({ id: 'grant-2' })),
      ],
    });
    await expect(schools(mixed)).resolves.toEqual(['school-2']);
  });

  const at1 = (world: ReturnType<typeof store>, factor = false) =>
    capabilitiesHeldAt(TENANT, SCHOOL, PERSON, NOW, world.tx, factor);

  it('AS-SC6 answers the listed ids held at the school, and only those', async () => {
    const world = two({
      grants: [
        grant(),
        grant({ id: 'grant-3', operations: [UNLISTED] }),
        grant(other({ id: 'grant-2', operations: ['research.result.issue'] })),
      ],
    });
    await expect(at1(world)).resolves.toEqual([NAMED]);
  });

  it('AS-SC6 an administrator without a named grant holds only its role list', async () => {
    const world = store({
      staff: [
        staffGrant({
          role: 'school_administrator',
          operations: [NAMED],
        }),
      ],
      grants: [],
    });
    // The one id of the administrator's own closed list among those listed.
    await expect(at1(world)).resolves.toEqual(['BP-GRADE-PUBLISH-001']);
  });

  it('AS-SC6 leaves out what needs a factor the session has not proved', async () => {
    const world = () =>
      store({
        grants: [
          grant(),
          grant({ id: 'grant-4', operations: [SECOND_FACTOR] }),
        ],
      });
    await expect(at1(world())).resolves.toEqual([NAMED]);
    await expect(at1(world(), true)).resolves.toEqual([NAMED, SECOND_FACTOR]);
  });

  it('AS-SC6 a revoked grant is gone at the next call', async () => {
    const world = store();
    await expect(at1(world)).resolves.toEqual([NAMED]);
    world.access_grant_revocations.rows.push({
      tenant_id: TENANT,
      grant_id: 'grant-1',
    });
    await expect(at1(world)).resolves.toEqual([]);
  });

  it('AS-SC6 over the row bound it answers none and says so', async () => {
    const warned = jest.spyOn(Logger.prototype, 'warn');
    warned.mockClear();
    const grants = Array.from({ length: 1001 }, (_unused, index) =>
      grant({ id: `g-${index}` }),
    );
    await expect(at1(store({ grants }))).resolves.toEqual([]);
    expect(warned).toHaveBeenCalledWith('school_capability_list_over_bound_total');
  });
});

describe('FR-072 the route form of the reader', () => {
  const request = (user: object) => ({
    user: { sub: PERSON, tenant_id: TENANT, ...user },
  });
  const since = { effective_from: at(-1e6) };
  const current = (overrides: Row = {}) =>
    store({
      staff: [staffGrant(since)],
      grants: [grant({ ...since, ...overrides })],
    });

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
    await expect(
      requireSchoolCapability(
        request({ sub: 'person-2' }),
        SCHOOL,
        NAMED,
        current().tx,
      ),
    ).rejects.toMatchObject({
      response: { code: 'OPERATION.NOT_PERMITTED' },
    });
  });

  it('AS-SC3 a second-factor row is admitted only with the factor', async () => {
    const world = current({ mfa_condition: 'REQUIRED' });
    await expect(
      requireSchoolCapability(request({}), SCHOOL, NAMED, world.tx),
    ).rejects.toMatchObject(STEP_UP);
    await expect(
      requireSchoolCapability(request({}), SCHOOL, NAMED, world.tx, true),
    ).resolves.toBeUndefined();
  });
});
