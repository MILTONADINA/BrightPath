/**
 * Feature 30 FR-072 / AS-SC1, AS-SC2: the one reader of a school capability.
 * The double applies the filters the reader sends (an unknown operator fails),
 * and each refusing case differs from an admitted one in a single fact.
 */
import { asTx } from '../../common/testing/prisma-double.spec-helper';
import { holdsCapability } from './school-capability-holding.helper';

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
    findMany: (query: { where: Row; take?: number }) =>
      Promise.resolve(found(query)),
    findFirst: (query: { where: Row }) =>
      Promise.resolve(found(query)[0] ?? null),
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
}

function store(world: World = {}) {
  const tx = {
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
  };
  return asTx(tx);
}

const held = (world: World = {}, capability = NAMED) =>
  holdsCapability(TENANT, SCHOOL, capability, PERSON, NOW, store(world));

describe('FR-072 the one reader of a school capability', () => {
  it('AS-SC1 a live grant naming the capability is held', async () => {
    await expect(held()).resolves.toBe(true);
  });

  it('AS-SC1 a live role grant whose list holds it is held', async () => {
    await expect(held({ grants: [roleGrant()] }, BY_ROLE)).resolves.toBe(true);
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
    ['a group', { type: 'group' }],
    ['deactivated', { is_active: false }],
    ['archived', { archived_at: at(-1) }],
    ['of another tenant', { tenant_id: 'tenant-b' }],
  ])('AS-SC2 leaf: a school that is %s answers no', async (_case, school) => {
    await expect(held({ school })).resolves.toBe(false);
  });

  it('AS-SC2 second factor: a grant that requires one is not held', async () => {
    const grants = [grant({ mfa_condition: 'REQUIRED' })];
    await expect(held({ grants })).resolves.toBe(false);
  });

  it('AS-SC2 purpose: a grant limited to purposes is not held', async () => {
    const grants = [grant({ purposes: ['safeguarding'] })];
    await expect(held({ grants })).resolves.toBe(false);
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
    await expect(holdsCapability(t, s, c, p, NOW, store())).resolves.toBe(
      false,
    );
  });
});
