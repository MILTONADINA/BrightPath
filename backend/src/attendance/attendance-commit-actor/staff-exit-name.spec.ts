import { fenceStaffExit } from '../../staff/staff-offboarding.helper';
import { authorizeStaffExit } from '../../staff/staff-offboarding-authorization.helper';
import { committedActor } from './attendance-commit-actor.helper';

jest.mock('../../auth/tenant-owner-continuity.guard', () => ({
  assertOwnerRemainsAfterUserRemoval: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../../auth/session-tracking.helper', () => ({
  revokeAllUserSessions: jest.fn().mockResolvedValue({ count: 1 }),
}));
jest.mock('../../staff/staff-offboarding-authorization.helper', () => ({
  ...jest.requireActual('../../staff/staff-offboarding-authorization.helper'),
  authorizeStaffExit: jest
    .fn()
    .mockResolvedValue({ tenantWide: true, organizationIds: [] }),
}));

/**
 * J045 (feature-31 FR-010): a staff exit is how a teacher leaves. It keeps
 * profiles.tenant_id, so the binding alone does not prove membership. This
 * drives the real exit fence and then reads the committer name.
 */
const TENANT = 'tenant-1';
const OTHER_TENANT = 'tenant-2';
const ORG = 'org-1';
const SIBLING_ORG = 'org-2';
const USER = 'user-1';
const NOW = new Date('2026-11-12T10:00:00.000Z');

type Row = Record<string, unknown>;

/** Equality and { in }: the predicates the exit and the name lookup send. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond && typeof cond === 'object') {
      return (cond as { in: unknown[] }).in.includes(row[key]);
    }
    return row[key] === cond;
  });
}

const role = (tenantId: string, organizationId: string): Row => ({
  id: `role-${tenantId}-${organizationId}`,
  user_id: USER,
  tenant_id: tenantId,
  organization_id: organizationId,
});

/** `grants` answers the current-grant page; its predicates are proved in attendance-commit-read.spec. */
function world(otherRoles: Row[], grants: Row[] = []) {
  const profile: Row = {
    id: USER,
    tenant_id: TENANT,
    full_name: 'Amina Otieno',
    status: 'active',
  };
  let roles: Row[] = [role(TENANT, ORG), ...otherRoles];
  const count = jest.fn().mockResolvedValue({ count: 1 });
  // Stored rows: the name read sees the exit state the fence itself wrote.
  const transition: Row = {
    id: 'exit-1',
    tenant_id: TENANT,
    organization_id: ORG,
    employment_id: 'emp-1',
    state: 'scheduled',
    effective_at: new Date('2026-11-12T09:00:00.000Z'),
    actor_id: 'admin-1',
  };
  const employment: Row = {
    id: 'emp-1',
    tenant_id: TENANT,
    organization_id: ORG,
    staff_id: 'staff-1',
    status: 'active',
    updated_at: new Date('2020-01-01T00:00:00.000Z'),
  };
  const staff: Row = {
    id: 'staff-1',
    tenant_id: TENANT,
    user_id: USER,
    organization_id: ORG,
  };
  const find = (row: Row) =>
    jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(matches(row, where) ? row : null),
    );
  const write = (row: Row) =>
    jest.fn(({ where, data }: { where: Row; data: Row }) => {
      if (!matches(row, where)) return Promise.resolve({ count: 0 });
      Object.assign(row, data);
      return Promise.resolve({ count: 1 });
    });
  const found = (row: Row) =>
    jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(matches(row, where) ? [row] : []),
    );
  const tx = {
    hr_exit_transitions: {
      findFirst: find(transition),
      findMany: found(transition),
      updateMany: write(transition),
    },
    hr_employments: {
      findFirst: find(employment),
      findMany: found(employment),
      updateMany: write(employment),
    },
    staff: {
      findFirst: find(staff),
      updateMany: count,
    },
    classes: { updateMany: count },
    dormitories: { updateMany: count },
    user_roles: {
      deleteMany: jest.fn(({ where }: { where: Row }) => {
        const before = roles.length;
        roles = roles.filter((r) => !matches(r, where));
        return Promise.resolve({ count: before - roles.length });
      }),
      count: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(roles.filter((r) => matches(r, where)).length),
      ),
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(roles.find((r) => matches(r, where)) ?? null),
      ),
    },
    access_grants: {
      findMany: jest.fn(
        ({
          where,
        }: {
          where: {
            principal_id: string;
            tenant_id: string;
            created_at?: { gt: Date };
          };
        }) =>
          Promise.resolve(
            grants.filter(
              (g) =>
                g.principal_id === where.principal_id &&
                g.tenant_id === where.tenant_id &&
                (!where.created_at ||
                  (g.created_at instanceof Date &&
                    g.created_at > where.created_at.gt)),
            ),
          ),
      ),
    },
    access_grant_revocations: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    profiles: {
      updateMany: jest.fn(({ data }: { data: Row }) => {
        Object.assign(profile, data);
        return Promise.resolve({ count: 1 });
      }),
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(matches(profile, where) ? profile : null),
      ),
    },
    subject_assignments: { updateMany: count },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $queryRaw: jest.fn().mockResolvedValue([{ generation: BigInt(1) }]),
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const supabase = {
    auth: {
      admin: { updateUserById: jest.fn().mockResolvedValue({ error: null }) },
    },
  };
  return { prisma, supabase, profile };
}

/** A current access grant of the committer in the tenant, made at `createdAt`. */
const commitGrant = (createdAt: string, organizationId = ORG): Row => ({
  id: `grant-${organizationId}`,
  principal_id: USER,
  tenant_id: TENANT,
  organization_id: organizationId,
  created_at: new Date(createdAt),
});
const BEFORE_EXIT = '2026-01-10T00:00:00.000Z';
const AFTER_EXIT = '2026-11-13T00:00:00.000Z';

async function exit(state: ReturnType<typeof world>) {
  const outcome = await fenceStaffExit(
    state.prisma as never,
    state.supabase as never,
    TENANT,
    'exit-1',
    NOW,
  );
  expect(outcome.state).toBe('effected');
  // The exit keeps the tenant binding on the profile.
  expect(state.profile.tenant_id).toBe(TENANT);
  return committedActor(state.prisma as never, TENANT, USER);
}

describe('J045: committer name after a staff exit', () => {
  it.each([
    ['holds no role anywhere else', []],
    ['still holds a role in another tenant', [role(OTHER_TENANT, ORG)]],
  ])(
    'shows no name once the committer has left the tenant and %s',
    async (_, otherRoles) => {
      await expect(exit(world(otherRoles))).resolves.toEqual({
        person_id: USER,
        display_name: null,
      });
    },
  );

  it('shows no name when the exit disabled the account and left a current grant behind', async () => {
    const state = world(
      [],
      [{ id: 'grant-1', principal_id: USER, tenant_id: TENANT }],
    );
    await expect(exit(state)).resolves.toEqual({
      person_id: USER,
      display_name: null,
    });
    expect(state.profile.status).toBe('archived');
  });

  it('shows no name when the exit left the commit grant behind and they hold a role in another tenant', async () => {
    const state = world([role(OTHER_TENANT, ORG)], [commitGrant(BEFORE_EXIT)]);
    await expect(exit(state)).resolves.toEqual({
      person_id: USER,
      display_name: null,
    });
    // Not archived: only the exit record says the grant is left over.
    expect(state.profile.status).toBe('active');
  });

  it('shows no name when a school exit leaves only a sibling-school grant made before it', async () => {
    jest
      .mocked(authorizeStaffExit)
      .mockResolvedValueOnce({ tenantWide: false, organizationIds: [ORG] });
    // The exit record does not say how far it reached, so the read fails closed.
    const state = world(
      [role(OTHER_TENANT, ORG)],
      [commitGrant(BEFORE_EXIT, SIBLING_ORG)],
    );
    await expect(exit(state)).resolves.toEqual({
      person_id: USER,
      display_name: null,
    });
  });

  it('shows no name when the grant was made after the exit was due but before it was fenced', async () => {
    // Due 09:00, fenced at NOW (10:00): the exit takes effect when it is fenced.
    const state = world(
      [role(OTHER_TENANT, ORG)],
      [commitGrant('2026-11-12T09:30:00.000Z')],
    );
    await expect(exit(state)).resolves.toEqual({
      person_id: USER,
      display_name: null,
    });
  });

  it('keeps the name when a grant was made after the exit', async () => {
    const state = world([role(OTHER_TENANT, ORG)], [commitGrant(AFTER_EXIT)]);
    await expect(exit(state)).resolves.toEqual({
      person_id: USER,
      display_name: 'Amina Otieno',
    });
  });

  it('keeps the name when a school exit leaves them at another school of the tenant', async () => {
    jest
      .mocked(authorizeStaffExit)
      .mockResolvedValueOnce({ tenantWide: false, organizationIds: [ORG] });
    await expect(exit(world([role(TENANT, SIBLING_ORG)]))).resolves.toEqual({
      person_id: USER,
      display_name: 'Amina Otieno',
    });
  });
});
